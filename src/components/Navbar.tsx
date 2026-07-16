'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, LogOut, Settings, ShieldCheck, User, Search, Heart, ShoppingBag, Menu, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getProfile, getMerchantDetails, isSupabaseConfigured } from '@/lib/db';
import { getCartCount } from '@/lib/cart';

interface UserSessionState {
  user: any | null;
  profile: { id: string; full_name: string; role: string; phone: string } | null;
  merchant: { id: string; referral_code: string; status: string; commission_rate: number } | null;
}

export default function Navbar() {
  const router = useRouter();
  const [sessionState, setSessionState] = useState<UserSessionState>({
    user: null,
    profile: null,
    merchant: null,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [cartCount, setCartCount] = useState<number>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Listen for cart updates
  useEffect(() => {
    setCartCount(getCartCount());

    const handleCartUpdate = () => {
      setCartCount(getCartCount());
    };

    window.addEventListener('cart-updated', handleCartUpdate);
    return () => {
      window.removeEventListener('cart-updated', handleCartUpdate);
    };
  }, []);

  // Sync auth state
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    async function syncUserSession(userObj: any) {
      if (!userObj) {
        setSessionState({ user: null, profile: null, merchant: null });
        setLoading(false);
        return;
      }

      try {
        const profile = await getProfile(userObj.id);
        let merchant = null;
        if (profile?.role === 'merchant') {
          merchant = await getMerchantDetails(userObj.id);
        }

        setSessionState({
          user: userObj,
          profile,
          merchant,
        });
      } catch (err) {
        console.error('Error syncing navbar session:', err);
      } finally {
        setLoading(false);
      }
    }

    // Get current session
    supabase.auth.getSession().then((res: any) => {
      syncUserSession(res?.data?.session?.user || null);
    });

    // Listen for changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      syncUserSession(session?.user || null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      setSessionState({ user: null, profile: null, merchant: null });
      router.push('/');
      router.refresh();
    } catch (err) {
      console.error('Signout error:', err);
    }
  };

  const { profile, merchant } = sessionState;

  return (
    <div className="w-full sticky top-0 z-50">
      {/* Top Black Announcement Bar */}
      <div className="bg-[#09090b] text-[10px] sm:text-xs font-semibold text-white/90 py-2.5 px-4 text-center tracking-wider uppercase flex items-center justify-center gap-2 select-none">
        <span>📍 Delivering around Nakuru & Nairobi</span>
        <span className="text-zinc-500">|</span>
        <span>🚚 Flat Delivery Fee: Ksh 130</span>
      </div>

      <header className="w-full border-b border-zinc-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            
            {/* Logo */}
            <div className="flex items-center gap-2">
              <Link href="/" className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center font-black text-white shadow-lg shadow-orange-500/20">
                  D
                </div>
                <span className="text-xl font-black tracking-tight text-[#09090b]">
                  Drop<span className="text-[#ea580c]">ify</span>
                </span>
              </Link>
            </div>

            {/* Navigation Links */}
            <nav className="hidden md:flex items-center gap-6">
              <Link
                href="/"
                className="text-sm font-semibold text-zinc-600 hover:text-[#ea580c] transition-colors"
              >
                Marketplace
              </Link>
              
              <Link
                href="/track"
                className="text-sm font-semibold text-zinc-600 hover:text-[#ea580c] transition-colors"
              >
                Track Order
              </Link>

              {/* Merchant Portal link: Only show if approved merchant */}
              {profile?.role === 'merchant' && merchant?.status === 'approved' && (
                <Link
                  href="/merchant"
                  className="text-sm font-bold text-[#ea580c] hover:text-orange-500 transition-colors flex items-center gap-1"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Merchant Portal
                </Link>
              )}

              {/* Admin Portal Link: Only show if admin */}
              {profile?.role === 'admin' && (
                <Link
                  href="/admin"
                  className="text-sm font-bold text-purple-600 hover:text-purple-500 transition-colors flex items-center gap-1"
                >
                  <Settings className="h-3.5 w-3.5" /> Admin Panel
                </Link>
              )}
            </nav>

            {/* Right Action buttons */}
            <div className="flex items-center gap-3.5">
              {/* E-commerce Utility Icons (matching reference) */}
              <button className="p-2 text-zinc-600 hover:text-[#ea580c] transition-colors cursor-pointer hidden sm:block">
                <Search className="h-4.5 w-4.5" />
              </button>
              <button className="p-2 text-zinc-600 hover:text-[#ea580c] transition-colors cursor-pointer hidden sm:block">
                <Heart className="h-4.5 w-4.5" />
              </button>

              {loading ? (
                <span className="h-4 w-4 border-2 border-zinc-500 border-t-transparent rounded-full animate-spin"></span>
              ) : !profile ? (
                // CASE A: NOT Logged In
                <>
                  <Link
                    href="/login"
                    className="text-sm font-bold text-zinc-600 hover:text-[#ea580c] transition-colors px-2 py-1.5 cursor-pointer"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center px-4 py-2 text-xs font-bold rounded-lg bg-[#09090b] text-white hover:bg-zinc-800 transition-all cursor-pointer"
                  >
                    Create Account
                  </Link>
                </>
              ) : (
                // Logged In States
                <div className="flex items-center gap-3">
                  {/* CASE B: Customer (show Earn as Merchant) */}
                  {profile.role === 'customer' && (
                    <Link
                      href="/merchant/signup"
                      className="inline-flex items-center justify-center px-4 py-2 text-xs font-bold rounded-lg bg-emerald-500/10 hover:bg-emerald-600 border border-emerald-500/20 text-emerald-600 hover:text-white transition-all cursor-pointer"
                    >
                      Earn as Merchant
                    </Link>
                  )}

                  {/* CASE C: Merchant Pending Application */}
                  {profile.role === 'merchant' && merchant?.status === 'pending' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                      Pending Approval
                    </span>
                  )}

                  {/* CASE D: Merchant Suspended */}
                  {profile.role === 'merchant' && merchant?.status === 'suspended' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-500/10 text-red-600 border border-red-500/20">
                      Suspended
                    </span>
                  )}

                  {/* Profile indicator name */}
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-600 font-semibold bg-zinc-100 border border-zinc-200 px-2.5 py-1.5 rounded-lg">
                    <User className="h-3 w-3 text-[#ea580c]" />
                    {profile.full_name.split(' ')[0]}
                  </span>

                  {/* Sign Out Button */}
                  <button
                    onClick={handleSignOut}
                    className="p-2 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-zinc-600 hover:text-[#ea580c] transition-colors cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              )}
              
              <Link
                href="/cart"
                className="inline-flex items-center justify-center p-2 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-zinc-600 hover:text-[#ea580c] transition-all relative cursor-pointer"
                title="View Shopping Cart"
              >
                <ShoppingBag className="h-4.5 w-4.5" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-[#ea580c] text-white text-[9px] font-black rounded-full flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>

              {/* Hamburger Button (Mobile Only) */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-zinc-600 hover:text-[#ea580c] transition-all relative cursor-pointer md:hidden"
                aria-label="Toggle Menu"
              >
                {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* Mobile Menu Panel */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-zinc-200 bg-white/95 backdrop-blur-md transition-all">
          <div className="space-y-1 px-4 pt-3 pb-5 flex flex-col">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-600 hover:text-[#ea580c] hover:bg-zinc-50 transition-colors"
            >
              Marketplace
            </Link>
            
            <Link
              href="/track"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-600 hover:text-[#ea580c] hover:bg-zinc-50 transition-colors"
            >
              Track Order
            </Link>

            {/* Merchant Portal link: Only show if approved merchant */}
            {profile?.role === 'merchant' && merchant?.status === 'approved' && (
              <Link
                href="/merchant"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-[#ea580c] hover:bg-orange-50 transition-colors"
              >
                <Sparkles className="h-4 w-4" /> Merchant Portal
              </Link>
            )}

            {/* Admin Portal Link: Only show if admin */}
            {profile?.role === 'admin' && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-purple-600 hover:bg-purple-50 transition-colors"
              >
                <Settings className="h-4 w-4" /> Admin Panel
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
