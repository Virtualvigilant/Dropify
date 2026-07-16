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
      const insertPayload = { ...payload };
      let { data, error } = await adminClient
        .from('products')
        .insert(insertPayload)
        .select()
        .single();
      
      if (error && error.message && error.message.includes('delivery_time')) {
        console.warn('Supabase products table is missing the delivery_time column. Inserting without it...');
        delete insertPayload.delivery_time;
        const retryResult = await adminClient
          .from('products')
          .insert(insertPayload)
          .select()
          .single();
        data = retryResult.data;
        error = retryResult.error;
      }
      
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
        // Fetch product selling price to calculate commission based on subtotal (selling_price * quantity)
        const { data: productData, error: productErr } = await adminClient
          .from('products')
          .select('selling_price')
          .eq('id', payload.product_id)
          .single();

        let commissionAmount = payload.amount * 0.10; // Fallback to 10% of total order amount
        if (!productErr && productData) {
          const subtotal = Number(productData.selling_price) * payload.quantity;
          commissionAmount = subtotal * 0.10;
        }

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

    if (action === 'createMultipleOrders') {
      const createdOrders = [];
      const ordersToInsert = payload.orders; // Array of { product_id, quantity, amount }

      for (const item of ordersToInsert) {
        const { data, error } = await adminClient
          .from('orders')
          .insert({
            product_id: item.product_id,
            customer_name: payload.customer_name,
            customer_phone: payload.customer_phone,
            delivery_address: payload.delivery_address,
            quantity: item.quantity,
            amount: item.amount,
            merchant_id: payload.merchant_id,
            referral_code_used: payload.referral_code_used,
            status: 'pending_payment',
          })
          .select()
          .single();
        if (error) throw error;
        createdOrders.push(data);

        // Log the commission row if merchant referred
        if (payload.merchant_id && data) {
          const { data: productData, error: productErr } = await adminClient
            .from('products')
            .select('selling_price')
            .eq('id', item.product_id)
            .single();

          let commissionAmount = item.amount * 0.10;
          if (!productErr && productData) {
            const subtotal = Number(productData.selling_price) * item.quantity;
            commissionAmount = subtotal * 0.10;
          }

          await adminClient.from('commissions').insert({
            order_id: data.id,
            merchant_id: payload.merchant_id,
            amount: commissionAmount,
            status: 'pending',
          });

          // Update click to converted
          await adminClient
            .from('referral_clicks')
            .update({ converted: true })
            .eq('merchant_id', payload.merchant_id)
            .eq('product_id', item.product_id)
            .order('clicked_at', { ascending: false })
            .limit(1);
        }
      }

      return NextResponse.json(createdOrders);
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

    if (action === 'updateMultipleOrdersPaymentStatus') {
      const { ids, status, mpesaReceipt } = payload;
      const updatedOrders = [];
      for (const id of ids) {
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
        updatedOrders.push(data);
      }
      return NextResponse.json(updatedOrders);
    }

    if (action === 'updateProduct') {
      const { id, data: updateData } = payload;
      const updatePayload = { ...updateData };
      let { data, error } = await adminClient
        .from('products')
        .update(updatePayload)
        .eq('id', id)
        .select()
        .single();
      
      if (error && error.message && error.message.includes('delivery_time')) {
        console.warn('Supabase products table is missing the delivery_time column. Updating without it...');
        delete updatePayload.delivery_time;
        const retryResult = await adminClient
          .from('products')
          .update(updatePayload)
          .eq('id', id)
          .select()
          .single();
        data = retryResult.data;
        error = retryResult.error;
      }
      
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'createCategory') {
      const { data, error } = await adminClient
        .from('categories')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'getCategories') {
      let { data, error } = await adminClient
        .from('categories')
        .select('*')
        .order('name');
      if (error) throw error;

      // Seed categories if any of the 20 are missing
      const requiredCategories = [
        { name: 'Earphones', slug: 'earphones' },
        { name: 'Men Shoes', slug: 'men-shoes' },
        { name: 'Personal Care', slug: 'personal-care' },
        { name: 'Women Bags', slug: 'women-bags' },
        { name: 'Appliances', slug: 'appliances' },
        { name: 'Phones', slug: 'phones' },
        { name: 'Women Accessories', slug: 'women-accessories' },
        { name: 'Kitchen', slug: 'kitchen' },
        { name: 'Refurbished Phones', slug: 'refurbished-phones' },
        { name: 'Laptops & Tablets', slug: 'laptops-tablets' },
        { name: 'Smartwatches', slug: 'smartwatches' },
        { name: 'Beauty', slug: 'beauty' },
        { name: 'Home', slug: 'home' },
        { name: 'Health Care', slug: 'health-care' },
        { name: 'TVs', slug: 'tvs' },
        { name: 'Wigs and Tools', slug: 'wigs-and-tools' },
        { name: 'Women Shoes', slug: 'women-shoes' },
        { name: 'Women Clothes', slug: 'women-clothes' },
        { name: 'Men Accessories', slug: 'men-accessories' },
        { name: 'Men Clothes', slug: 'men-clothes' }
      ];

      const existingSlugs = (data || []).map((c: any) => c.slug);
      const toInsert = requiredCategories.filter(rc => !existingSlugs.includes(rc.slug));

      if (toInsert.length > 0) {
        const { data: inserted, error: insertError } = await adminClient
          .from('categories')
          .insert(toInsert)
          .select();
        
        if (insertError) {
          console.error('Error seeding missing categories:', insertError);
        } else if (inserted) {
          data = [...(data || []), ...inserted];
          data.sort((a, b) => a.name.localeCompare(b.name));
        }
      }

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

    if (action === 'getMerchantDetails') {
      const { id } = payload;
      const { data, error } = await adminClient
        .from('merchants')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return NextResponse.json(data);
    }

    if (action === 'getMerchantsForAdmin') {
      const { data: merchantsData, error: merchantsError } = await adminClient
        .from('merchants')
        .select('*, profiles(*)');
      if (merchantsError) throw merchantsError;

      const merchantsWithStats = await Promise.all((merchantsData || []).map(async (m: any) => {
        const { count: salesCount } = await adminClient
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('merchant_id', m.id)
          .eq('status', 'paid');
            
        const { data: comms } = await adminClient
           .from('commissions')
           .select('amount, status')
           .eq('merchant_id', m.id);
            
        const totalEarned = (comms || []).reduce((acc: number, curr: any) => acc + curr.amount, 0);
        const totalPaid = (comms || [])
           .filter((c: any) => c.status === 'paid')
           .reduce((acc: number, curr: any) => acc + curr.amount, 0);
            
        return {
          ...m,
          full_name: m.profiles?.full_name,
          phone: m.profiles?.phone,
          role: m.profiles?.role,
          total_sales_count: salesCount || 0,
          total_commission_earned: totalEarned || 0,
          total_commission_paid: totalPaid || 0,
        };
      }));

      return NextResponse.json(merchantsWithStats);
    }

    if (action === 'toggleCuration') {
      const { merchantId, productId, isCurated } = payload;
      if (isCurated) {
        const { error } = await adminClient
          .from('merchant_products')
          .delete()
          .eq('merchant_id', merchantId)
          .eq('product_id', productId);
        if (error) throw error;
      } else {
        const { error } = await adminClient
          .from('merchant_products')
          .insert({
            merchant_id: merchantId,
            product_id: productId,
          });
        if (error) throw error;
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid catalog action.' }, { status: 400 });
  } catch (err: any) {
    console.error('Catalog admin API error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
