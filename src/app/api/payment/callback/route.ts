import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    console.log('Received M-Pesa Callback Webhook:', JSON.stringify(body));

    if (!body || !body.Body || !body.Body.stkCallback) {
      return NextResponse.json({ success: false, message: 'Invalid callback payload' }, { status: 400 });
    }

    const callbackData = body.Body.stkCallback;
    const resultCode = callbackData.ResultCode;
    const resultDesc = callbackData.ResultDesc;
    const checkoutRequestId = callbackData.CheckoutRequestID;
    const merchantRequestId = callbackData.MerchantRequestID;

    // Initialize Supabase Admin client to bypass RLS policies
    const supabaseAdmin = getSupabaseAdmin();

    // Check if the transaction failed
    if (resultCode !== 0 && resultCode !== '0') {
      console.warn(`M-Pesa payment failed/cancelled. Code: ${resultCode}, Desc: ${resultDesc}`);
      
      // Update order status to cancelled if found
      await supabaseAdmin
        .from('orders')
        .update({ status: 'cancelled' })
        .eq('checkout_request_id', checkoutRequestId);

      return NextResponse.json({ success: true, message: 'Failure acknowledged' });
    }

    // Extract metadata values
    const metadataItems = callbackData.CallbackMetadata?.Item || [];
    const mpesaReceipt = metadataItems.find((item: any) => item.Name === 'MpesaReceiptNumber')?.Value;
    const paidAmount = metadataItems.find((item: any) => item.Name === 'Amount')?.Value;
    const payerPhone = metadataItems.find((item: any) => item.Name === 'PhoneNumber')?.Value;

    console.log(`Successful M-Pesa Payment: Receipt: ${mpesaReceipt}, Amount: ${paidAmount}, Payer: ${payerPhone}`);

    // 1. Try finding and updating the order by CheckoutRequestID
    let { data: order, error } = await supabaseAdmin
      .from('orders')
      .update({
        status: 'paid',
        mpesa_receipt: mpesaReceipt,
      })
      .eq('checkout_request_id', checkoutRequestId)
      .select()
      .single();

    // 2. Fallback: Find by phone lookup if CheckoutRequestID is missing or not matched
    if (!order) {
      console.log('CheckoutRequestID not matched. Trying phone-based fallback...');
      
      // Format phone numbers to match both possibilities (e.g. 0712... or 254712...)
      const phoneStr = payerPhone ? payerPhone.toString() : '';
      const phoneVariations = [];
      if (phoneStr) {
        phoneVariations.push(phoneStr);
        if (phoneStr.startsWith('254')) {
          phoneVariations.push('0' + phoneStr.substring(3));
        } else if (phoneStr.startsWith('0')) {
          phoneVariations.push('254' + phoneStr.substring(1));
        }
      }

      // Fetch the latest pending order for this customer
      const { data: pendingOrders } = await supabaseAdmin
        .from('orders')
        .select('*')
        .in('customer_phone', phoneVariations)
        .eq('status', 'pending_payment')
        .order('created_at', { ascending: false })
        .limit(1);

      if (pendingOrders && pendingOrders.length > 0) {
        const matchingOrder = pendingOrders[0];
        
        // Update the order status to paid
        const { data: updated } = await supabaseAdmin
          .from('orders')
          .update({
            status: 'paid',
            mpesa_receipt: mpesaReceipt,
            checkout_request_id: checkoutRequestId // save it for future references
          })
          .eq('id', matchingOrder.id)
          .select()
          .single();

        order = updated;
      }
    }

    if (!order) {
      console.error(`Could not locate order for payment validation. Receipt: ${mpesaReceipt}`);
      return NextResponse.json({ success: false, message: 'Order mapping failed' }, { status: 404 });
    }

    console.log(`Order ${order.id} status successfully updated to 'paid'.`);

    // 3. Process referral commissions if order has a merchant_id
    if (order.merchant_id) {
      // Get merchant details to find their custom commission rate
      const { data: merchant } = await supabaseAdmin
        .from('merchants')
        .select('commission_rate')
        .eq('id', order.merchant_id)
        .single();

      const rate = merchant?.commission_rate || 0.10;
      const commissionAmount = order.amount * rate;

      // Upsert the commission record
      await supabaseAdmin
        .from('commissions')
        .insert({
          order_id: order.id,
          merchant_id: order.merchant_id,
          amount: commissionAmount,
          status: 'pending', // stays pending until product is marked 'delivered'
        });

      // Update click analytics to converted
      await supabaseAdmin
        .from('referral_clicks')
        .update({ converted: true })
        .eq('merchant_id', order.merchant_id)
        .eq('product_id', order.product_id)
        .order('clicked_at', { ascending: false })
        .limit(1);

      console.log(`Attributed commission of Ksh ${commissionAmount} to Merchant ID: ${order.merchant_id}`);
    }

    return NextResponse.json({ success: true, message: 'Callback processed successfully' });
  } catch (err: any) {
    console.error('Error handling M-Pesa Callback:', err);
    return NextResponse.json({ success: false, message: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
