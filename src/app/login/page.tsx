'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Sparkles, CheckCircle, ArrowLeft } from 'lucide-react';

function CustomerLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'signup' ? 'signup' : 'signin';

  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(initialTab);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');

  // Clear messages on tab change
  useEffect(() => {
    setErrorMessage('');
    setSuccessMessage('');
  }, [activeTab]);

  // Handle Login
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      setSuccessMessage('Logged in successfully! Redirecting...');
      router.push('/');
      router.refresh();
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Signup
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      // 1. Check if passwords and email are set
      if (!email || !password || !fullName || !phone) {
        throw new Error('All fields are required.');
      }

      // 2. Call registration API to register user + profile creation (avoiding triggers mismatch)
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, fullName, phone, role: 'customer' }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create account.');
      }

      setSuccessMessage('Account created successfully! Signing you in...');
      
      // Auto Sign In after successful registration
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
      if (signInErr) {
        setErrorMessage('Account created, but auto sign-in failed. Please login manually.');
        setActiveTab('signin');
      } else {
        router.push('/');
        router.refresh();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred during account creation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 bg-white flex items-center justify-center py-20 px-4 min-h-screen">
      <div className="w-full max-w-md border border-zinc-200 p-8 rounded-3xl relative overflow-hidden bg-white shadow-sm">
        <div className="absolute top-0 right-0 -z-10 h-32 w-32 rounded-full bg-orange-500/5 blur-3xl pulse-glow"></div>
        
        <div className="text-center mb-8">
          <div className="h-12 w-12 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center font-bold text-white shadow-sm mx-auto mb-4">
            <Sparkles className="h-6 w-6 text-[#ea580c]" />
          </div>
          <h1 className="text-2xl font-black text-zinc-950">Join Dropify</h1>
          <p className="text-sm text-zinc-500 mt-2">
            Create an account to shop, track deliveries, or apply to sell as a merchant.
          </p>
        </div>

        {/* Tab switchers */}
        <div className="flex bg-zinc-100 border border-zinc-200 p-1 rounded-xl mb-6">
          <button
            onClick={() => setActiveTab('signin')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === 'signin'
                ? 'bg-white text-zinc-950 shadow'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => setActiveTab('signup')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === 'signup'
                ? 'bg-white text-zinc-950 shadow'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Create Account
          </button>
        </div>

        {errorMessage && (
          <div className="p-3 mb-5 rounded-lg bg-red-50 border border-red-200 text-red-650 text-xs font-semibold">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="p-3 mb-5 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 text-xs font-semibold flex items-center gap-2">
            <CheckCircle className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* TAB 1: SIGN IN */}
        {activeTab === 'signin' && (
          <form onSubmit={handleSignIn} className="flex flex-col gap-5">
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
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field w-full text-sm bg-white border-zinc-200 text-zinc-900"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 mt-2 glow-btn text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        )}

        {/* TAB 2: SIGN UP */}
        {activeTab === 'signup' && (
          <form onSubmit={handleSignUp} className="flex flex-col gap-5">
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
                Contact Phone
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

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 mt-2 glow-btn text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                'Create Account'
              )}
            </button>
          </form>
        )}

        <div className="mt-8 border-t border-zinc-100 pt-6 text-center">
          <Link href="/" className="text-xs text-zinc-500 hover:text-[#ea580c] flex items-center justify-center gap-1 font-semibold">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Marketplace Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 bg-white flex items-center justify-center py-20 px-4 min-h-screen">
        <div className="w-full max-w-md border border-zinc-200 p-8 rounded-3xl bg-white shadow-sm text-center">
          <p className="text-sm text-zinc-500 font-semibold">Loading login form...</p>
        </div>
      </div>
    }>
      <CustomerLoginForm />
    </Suspense>
  );
}
