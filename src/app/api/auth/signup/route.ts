import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = body.email;
    const password = body.password;
    const fullName = body.fullName || body.full_name;
    const phone = body.phone;
    const storeName = body.storeName || body.store_name;
    const referralCode = body.referralCode || body.referral_code || body.preferredCode || body.preferred_code;
    const role = body.role || 'merchant';

    if (!email || !password || !fullName || !phone) {
      return NextResponse.json({ error: 'Missing required signup fields.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 1. Create the user in Auth with email auto-confirmation
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (authError || !authData.user) {
      return NextResponse.json({ error: authError?.message || 'Failed to create auth user.' }, { status: 400 });
    }

    const userId = authData.user.id;
    const combinedName = role === 'merchant' && storeName ? `${fullName} (${storeName})` : fullName;

    // 2. Insert into profiles (RLS bypassed via service role client)
    const { error: profileError } = await supabaseAdmin.from('profiles').insert({
      id: userId,
      full_name: combinedName,
      phone: phone,
      role: role,
    });

    if (profileError) {
      // Clean up user if profile fails
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: profileError.message }, { status: 400 });
    }

    let codeToUse = '';
    // 3. If role is merchant, insert into merchants
    if (role === 'merchant') {
      codeToUse = referralCode || `MERCH${Math.floor(1000 + Math.random() * 9000)}`;
      const { error: merchantError } = await supabaseAdmin.from('merchants').insert({
        id: userId,
        referral_code: codeToUse.toUpperCase(),
        status: 'pending', // Pending admin approval by default
        commission_rate: 0.10,
      });

      if (merchantError) {
        // Clean up profile and user if merchant fails
        await supabaseAdmin.from('profiles').delete().eq('id', userId);
        await supabaseAdmin.auth.admin.deleteUser(userId);
        return NextResponse.json({ error: merchantError.message }, { status: 400 });
      }
    }

    return NextResponse.json({ success: true, userId, referralCode: codeToUse, referral_code: codeToUse });
  } catch (err: any) {
    console.error('Signup error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
