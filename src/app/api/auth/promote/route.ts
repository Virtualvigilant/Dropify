import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const userId = body.userId || body.user_id;
    const storeName = body.storeName || body.store_name;
    const referralCode = body.referralCode || body.referral_code || body.preferredCode || body.preferred_code;
    const fullName = body.fullName || body.full_name;
    const phone = body.phone;

    if (!userId || !storeName) {
      return NextResponse.json({ error: 'Missing required promote fields.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 1. Check if user profile already exists
    const { data: profile, error: fetchErr } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (fetchErr || !profile) {
      return NextResponse.json({ error: 'User profile not found.' }, { status: 404 });
    }

    const combinedName = `${fullName || profile.full_name} (${storeName})`;

    // 2. Update profile to merchant role
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        full_name: combinedName,
        phone: phone || profile.phone,
        role: 'merchant',
      })
      .eq('id', userId);

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }

    // 3. Insert into merchants
    const codeToUse = referralCode || `MERCH${Math.floor(1000 + Math.random() * 9000)}`;
    const { error: merchantError } = await supabaseAdmin.from('merchants').insert({
      id: userId,
      referral_code: codeToUse.toUpperCase(),
      status: 'pending', // Pending admin approval by default
      commission_rate: 0.10,
    });

    if (merchantError) {
      // Rollback profile role
      await supabaseAdmin
        .from('profiles')
        .update({
          full_name: profile.full_name,
          phone: profile.phone,
          role: profile.role,
        })
        .eq('id', userId);
      return NextResponse.json({ error: merchantError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, referralCode: codeToUse, referral_code: codeToUse });
  } catch (err: any) {
    console.error('Promotion error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
