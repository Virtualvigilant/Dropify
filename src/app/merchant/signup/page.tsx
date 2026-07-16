'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { getMerchantDetails } from '@/lib/db';
import { ShieldCheck, ArrowRight, Star, Sparkles } from 'lucide-react';

export default function MerchantSignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [storeName, setStoreName] = useState<string>('');
  const [preferredCode, setPreferredCode] = useState<string>('');

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successCode, setSuccessCode] = useState<string>('');

  useEffect(() => {
    async function checkUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setCurrentUser(session.user);
        
        // Auto fill details from their existing profile
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, phone')
          .eq('id', session.user.id)
          .single();

        if (profile) {
          setFullName(profile.full_name || '');
          setPhone(profile.phone || '');
        }

        // Check if they already have an active merchant application
        const merchant = await getMerchantDetails(session.user.id);
        if (merchant) {
          if (merchant.status === 'approved') {
            router.push('/merchant');
          } else {
            setSuccessCode(merchant.referral_code);
          }
        }
      }
    }
    checkUser();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      if (currentUser) {
        // Logged in user: promote to merchant and setup storefront
        const token = (await supabase.auth.getSession()).data.session?.access_token;
        const res = await fetch('/api/auth/promote', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({
            userId: currentUser.id,
            storeName,
            referralCode: preferredCode.toUpperCase(),
            fullName,
            phone,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to apply storefront.');
        }

        setSuccessCode(data.referral_code || data.referralCode);
      } else {
        // Logged out user: register brand new account as merchant
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            fullName,
            phone,
            role: 'merchant',
            storeName,
            referralCode: preferredCode.toUpperCase(),
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to submit application.');
        }

        setSuccessCode(data.referral_code || data.referralCode);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred during submission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successCode) {
    return (
      <div className="flex-1 bg-white flex items-center justify-center py-20 px-4">
        <div className="w-full max-w-md border border-zinc-200 p-8 rounded-[2rem] text-center relative overflow-hidden bg-white shadow-sm">
          <div className="absolute top-0 right-0 -z-10 h-32 w-32 rounded-full bg-orange-500/5 blur-3xl pulse-glow"></div>
          
          <div className="h-16 w-16 bg-orange-50 border border-orange-100 text-[#ea580c] rounded-full flex items-center justify-center text-3xl mx-auto mb-6">
            <ShieldCheck className="h-8 w-8 text-[#ea580c]" />
          </div>

          <h1 className="text-2xl font-black text-zinc-950">Application Submitted!</h1>
          <p className="text-sm text-zinc-500 mt-2">
            Your merchant storefront is created and is pending administrator approval.
          </p>

          <div className="my-8 bg-[#f8f9fa] p-6 rounded-2xl border border-zinc-200">
            <span className="text-[10px] text-zinc-400 block uppercase tracking-wider mb-2 font-bold">
              Your Store Referral Code
            </span>
            <strong className="text-3xl font-black text-[#ea580c] tracking-widest uppercase">
              {successCode}
            </strong>
            <span className="text-xs text-zinc-500 mt-3 block leading-relaxed">
              You will be able to log in and access your dashboard once approved by the administrator.
            </span>
          </div>

          <button
            onClick={() => router.push('/merchant')}
            className="w-full py-4 glow-btn text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            Go to Login Portal <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-white py-16 px-4">
      <div className="mx-auto max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Onboarding Benefits Column */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-[#ea580c] border border-orange-100 w-max uppercase tracking-wider">
            🚀 Join our Merchant Network
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-zinc-950 tracking-tight leading-tight">
            Sell Products without Holding Any Stock
          </h1>
          <p className="text-zinc-500 text-sm leading-relaxed">
            Dropify handles the sourcing, fulfillment, delivery, and payments. All you need
            to do is curate and share links to earn.
          </p>

          <div className="flex flex-col gap-5 mt-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ea580c] shrink-0 font-bold">
                ⭐
              </div>
              <div>
                <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">10% Standard Commission</h4>
                <p className="text-xs text-zinc-500 mt-0.5">High payouts on premium-curated items.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ea580c] shrink-0 font-bold">
                📲
              </div>
              <div>
                <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">WhatsApp Deep Links</h4>
                <p className="text-xs text-zinc-500 mt-0.5">Share directly to chats or status in 1-click.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ea580c] shrink-0 font-bold">
                💰
              </div>
              <div>
                <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Instant M-Pesa Payouts</h4>
                <p className="text-xs text-zinc-500 mt-0.5">Earnings sent to your mobile wallet once delivered.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7 w-full max-w-xl mx-auto lg:mx-0">
          <div className="border border-zinc-200 p-8 sm:p-10 rounded-[2rem] bg-white shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 -z-10 h-32 w-32 rounded-full bg-orange-500/5 blur-3xl pulse-glow"></div>
            
            <h2 className="text-xl font-bold text-zinc-950 mb-6">Merchant Application</h2>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              {errorMessage && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-650 text-xs font-semibold">
                  {errorMessage}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. John Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="input-field w-full text-sm bg-white border-zinc-200 text-zinc-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                    Payout Phone (M-Pesa)
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 0712345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field w-full text-sm bg-white border-zinc-200 text-zinc-900"
                  />
                </div>
              </div>

              {!currentUser && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="john@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input-field w-full text-sm bg-white border-zinc-200 text-zinc-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Min 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input-field w-full text-sm bg-white border-zinc-200 text-zinc-900"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                  Store / Boutique Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alice's Electronics Hub"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="input-field w-full text-sm bg-white border-zinc-200 text-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                  Preferred Referral Code (Optional)
                </label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="e.g. ALICE10 (Leave blank for auto-generate)"
                  value={preferredCode}
                  onChange={(e) => setPreferredCode(e.target.value)}
                  className="input-field w-full text-sm uppercase bg-white border-zinc-200 text-zinc-900"
                />
                <span className="text-[10px] text-zinc-400 mt-1.5 block font-semibold">
                  Short unique code customers will see in checkout link.
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 mt-4 glow-btn text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    <span>Submitting Application...</span>
                  </>
                ) : (
                  <>
                    <span>Apply Storefront</span> <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
