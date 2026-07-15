import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const { action, payload } = await request.json();
    const adminClient = getSupabaseAdmin();

    if (action === 'createCategory') {
      const { data, error } = await adminClient
        .from('categories')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'createProduct') {
      const { data, error } = await adminClient
        .from('products')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'createShop') {
      const { data, error } = await adminClient
        .from('shops')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'updateMerchantStatus') {
      const { id, status } = payload;
      const { data, error } = await adminClient
        .from('merchants')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'updateOrderStatus') {
      const { id, status, deliveredAt } = payload;
      const { data, error } = await adminClient
        .from('orders')
        .update({
          status,
          delivered_at: deliveredAt
        })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'createOrder') {
      const { data, error } = await adminClient
        .from('orders')
        .insert({
          product_id: payload.product_id,
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone,
          delivery_address: payload.delivery_address,
          quantity: payload.quantity,
          amount: payload.amount,
          merchant_id: payload.merchant_id,
          referral_code_used: payload.referral_code_used,
          status: 'pending_payment',
        })
        .select()
        .single();
      if (error) throw error;

      // Log the commission row if there was a merchant referred
      if (payload.merchant_id && data) {
        const commissionAmount = payload.amount * 0.10;
        await adminClient.from('commissions').insert({
          order_id: data.id,
          merchant_id: payload.merchant_id,
          amount: commissionAmount,
          status: 'pending',
        });
        
        // Update the referral click to converted
        await adminClient
          .from('referral_clicks')
          .update({ converted: true })
          .eq('merchant_id', payload.merchant_id)
          .eq('product_id', payload.product_id)
          .order('clicked_at', { ascending: false })
          .limit(1);
      }

      return NextResponse.json(data);
    }

    if (action === 'updateOrderPaymentStatus') {
      const { id, status, mpesaReceipt } = payload;
      const { data, error } = await adminClient
        .from('orders')
        .update({
          status,
          mpesa_receipt: mpesaReceipt
        })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'updateProduct') {
      const { id, data: updateData } = payload;
      const { data, error } = await adminClient
        .from('products')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'getCategories') {
      const { data, error } = await adminClient
        .from('categories')
        .select('*')
        .order('name');
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'getShops') {
      const { data, error } = await adminClient
        .from('shops')
        .select('*')
        .order('name');
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'getProductsForAdmin') {
      const { data, error } = await adminClient
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: 'Invalid catalog action.' }, { status: 400 });
  } catch (err: any) {
    console.error('Catalog admin API error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
