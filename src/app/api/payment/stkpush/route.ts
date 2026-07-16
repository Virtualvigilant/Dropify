import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

// Helper to format phone number to 254XXXXXXXXX
function formatPhoneNumber(phone: string): string {
  let cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '254' + cleaned.substring(1);
  } else if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  } else if (!cleaned.startsWith('254') && cleaned.length === 9) {
    cleaned = '254' + cleaned;
  }
  return cleaned;
}

// Helper to get Daraja access token
async function getDarajaAccessToken(): Promise<string> {
  const consumerKey = process.env.DARAJA_CONSUMER_KEY;
  const consumerSecret = process.env.DARAJA_CONSUMER_SECRET;
  const env = process.env.DARAJA_ENV || 'sandbox';

  if (!consumerKey || !consumerSecret) {
    throw new Error('M-Pesa Consumer Key or Consumer Secret is missing.');
  }

  const credentials = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
  const url =
    env === 'production'
      ? 'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'
      : 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials';

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Basic ${credentials}`,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Failed to fetch Daraja Access Token: ${errText}`);
  }

  const data = await response.json();
  return data.access_token;
}

export async function POST(request: Request) {
  try {
    const { orderId, phoneNumber, amount } = await request.json();

    if (!orderId || !phoneNumber || !amount) {
      return NextResponse.json(
        { success: false, message: 'Missing orderId, phoneNumber, or amount' },
        { status: 400 }
      );
    }

    const orderIds = Array.isArray(orderId) ? orderId : [orderId];
    const firstOrderId = orderIds[0];

    const shortcode = process.env.DARAJA_SHORTCODE || '174379';
    const passkey = process.env.DARAJA_PASSKEY;
    const env = process.env.DARAJA_ENV || 'sandbox';
    const callbackUrl = process.env.DARAJA_CALLBACK_URL;

    if (!passkey) {
      return NextResponse.json(
        { success: false, message: 'M-Pesa Passkey is not configured' },
        { status: 500 }
      );
    }

    if (!callbackUrl) {
      return NextResponse.json(
        { success: false, message: 'M-Pesa Callback URL is not configured' },
        { status: 500 }
      );
    }

    // 1. Get access token
    let accessToken: string;
    try {
      accessToken = await getDarajaAccessToken();
    } catch (tokenErr: any) {
      console.error('Error fetching access token:', tokenErr);
      return NextResponse.json(
        { success: false, message: `Auth error: ${tokenErr.message}` },
        { status: 401 }
      );
    }

    // 2. Prepare request data
    const formattedPhone = formatPhoneNumber(phoneNumber);
    const timestamp = new Date()
      .toISOString()
      .replace(/[^0-9]/g, '')
      .slice(0, 14); // Format: YYYYMMDDHHmmss

    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
    
    // Round amount to nearest integer (Daraja requirement for C2B/STK)
    const formattedAmount = Math.round(amount);

    const requestBody = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline', // Or CustomerBuyGoodsOnline
      Amount: formattedAmount,
      PartyA: formattedPhone,
      PartyB: shortcode,
      PhoneNumber: formattedPhone,
      CallBackURL: callbackUrl,
      AccountReference: `Order-${firstOrderId.substring(0, 6)}`,
      TransactionDesc: `Pay for ${orderIds.length} items`,
    };

    const processRequestUrl =
      env === 'production'
        ? 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest'
        : 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest';

    console.log('Sending STK Push payload to Safaricom:', JSON.stringify(requestBody));

    // 3. Dispatch STK Push
    const response = await fetch(processRequestUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    const result = await response.json();
    console.log('Safaricom STK Response:', result);

    if (response.ok && (result.ResponseCode === '0' || result.ResponseCode === 0)) {
      // Update order in database with checkout_request_id
      try {
        const supabaseAdmin = getSupabaseAdmin();
        const { error: updateErr } = await supabaseAdmin
          .from('orders')
          .update({ checkout_request_id: result.CheckoutRequestID })
          .in('id', orderIds);
        
        if (updateErr) throw updateErr;
        console.log(`Associated orders [${orderIds.join(', ')}] with checkoutRequestID ${result.CheckoutRequestID}`);
      } catch (dbErr) {
        console.error('Error updating order checkoutRequestID in database:', dbErr);
      }

      return NextResponse.json({
        success: true,
        message: 'STK push initiated successfully',
        merchantRequestID: result.MerchantRequestID,
        checkoutRequestID: result.CheckoutRequestID,
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          message: result.ResponseDescription || result.errorMessage || 'Safaricom declined the request',
        },
        { status: 400 }
      );
    }
  } catch (err: any) {
    console.error('STK Push internal error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
