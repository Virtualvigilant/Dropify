'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  DollarSign,
  Share2,
  Users,
  CheckCircle,
  Clock,
  ExternalLink,
  MessageSquare,
  Sparkles,
  ShoppingBag,
  ListFilter,
  LogOut,
  Copy,
  ChevronRight,
} from 'lucide-react';
import {
  getProducts,
  getCategories,
  isSupabaseConfigured,
  getProfile,
  getMerchantDetails,
  getCuratedProductIds,
} from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { Product, Category, Order } from '@/lib/mock-data';

export default function MerchantPortal() {
  // Auth Session State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [merchantData, setMerchantData] = useState<{
    id: string;
    referral_code: string;
    commission_rate: number;
    total_sales_count?: number;
    total_commission_earned?: number;
    total_commission_paid?: number;
  } | null>(null);

  // Tab State
  const [activeTab, setActiveTab] = useState<'overview' | 'storefront' | 'orders' | 'payouts'>('overview');

  // Products Curation State
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [curatedProductIds, setCuratedProductIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Orders State
  const [referredOrders, setReferredOrders] = useState<Order[]>([]);

  // UI state
  const [loginError, setLoginError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 1. Initial Load - check session
  useEffect(() => {
    async function checkSession() {
      if (!isSupabaseConfigured()) return;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const profile = await getProfile(session.user.id);
          if (profile && profile.role === 'merchant') {
            const details = await getMerchantDetails(session.user.id);
            if (details && details.status === 'approved') {
              setMerchantData({
                id: details.id,
                referral_code: details.referral_code,
                commission_rate: details.commission_rate,
              });
              setIsLoggedIn(true);
            } else {
              await supabase.auth.signOut();
            }
          }
        }
      } catch (err) {
        console.error('Session check error:', err);
      }
    }
    checkSession();
  }, []);

  // 2. Load Dashboard Data once logged in
  useEffect(() => {
    if (!isLoggedIn || !merchantData) return;

    async function loadDashboardData() {
      setLoading(true);
      try {
        const [allProducts, allCategories, dbCurated, { data: dbOrders }] = await Promise.all([
          getProducts(),
          getCategories(),
          getCuratedProductIds(merchantData!.id),
          supabase.from('orders').select('*').eq('merchant_id', merchantData!.id),
        ]);
        setProducts(allProducts);
        setCategories(allCategories);
        setCuratedProductIds(dbCurated || []);
        setReferredOrders(dbOrders || []);
      } catch (err) {
        console.error('Error loading merchant dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [isLoggedIn, merchantData]);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    setLoginError('');

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setLoginError(error.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        const profile = await getProfile(data.user.id);
        if (!profile || profile.role !== 'merchant') {
          await supabase.auth.signOut();
          setLoginError('Access denied. This portal is for merchants only.');
          setLoading(false);
          return;
        }

        const details = await getMerchantDetails(data.user.id);
        if (!details) {
          await supabase.auth.signOut();
          setLoginError('Merchant profile not found.');
          setLoading(false);
          return;
        }

        if (details.status === 'pending') {
          await supabase.auth.signOut();
          setLoginError('Your merchant application is pending admin approval.');
          setLoading(false);
          return;
        }

        if (details.status === 'suspended') {
          await supabase.auth.signOut();
          setLoginError('Your merchant account has been suspended.');
          setLoading(false);
          return;
        }

        setMerchantData({
          id: details.id,
          referral_code: details.referral_code,
          commission_rate: details.commission_rate,
        });
        setIsLoggedIn(true);
      }
    } catch (err) {
      setLoginError('Failed to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Logout error:', err);
    }
    setIsLoggedIn(false);
    setMerchantData(null);
    setEmail('');
    setPassword('');
  };

  // Toggle Curation in Database
  const handleToggleCuration = async (productId: string) => {
    if (!merchantData) return;
    const isCurated = curatedProductIds.includes(productId);

    try {
      if (isCurated) {
        const { error } = await supabase
          .from('merchant_products')
          .delete()
          .eq('merchant_id', merchantData.id)
          .eq('product_id', productId);
        if (error) throw error;
        setCuratedProductIds((prev) => prev.filter((id) => id !== productId));
      } else {
        const { error } = await supabase
          .from('merchant_products')
          .insert({
            merchant_id: merchantData.id,
            product_id: productId,
          });
        if (error) throw error;
        setCuratedProductIds((prev) => [...prev, productId]);
      }
    } catch (err) {
      console.error('Error toggling curation:', err);
    }
  };
  // Handle Copy Link
  const handleCopyLink = (slug: string, id: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/p/${slug}?ref=${merchantData?.referral_code}`;
    navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Calculate Metrics
  const calculatedEarnings = referredOrders
    .filter((o) => o.status === 'paid' || o.status === 'sourcing' || o.status === 'out_for_delivery' || o.status === 'delivered')
    .reduce((sum, o) => sum + o.amount * 0.10, 0);

  const pendingPayoutBalance = referredOrders
    .filter((o) => o.status === 'delivered') // eligible for payouts only when delivered
    .reduce((sum, o) => sum + o.amount * 0.10, 0);

  const mockClicks = 42; // static clicks for demonstration analytics
  const conversionRate = mockClicks > 0 ? ((referredOrders.length / mockClicks) * 100).toFixed(1) : '0.0';

  if (!isLoggedIn) {
    return (
      <div className="flex-1 bg-white flex items-center justify-center py-20 px-4">
        <div className="w-full max-w-md border border-zinc-200 p-8 rounded-3xl relative overflow-hidden bg-white shadow-sm">
          <div className="absolute top-0 right-0 -z-10 h-32 w-32 rounded-full bg-orange-500/5 blur-3xl pulse-glow"></div>
          
          <div className="text-center mb-8">
            <div className="h-12 w-12 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center font-bold text-white shadow-sm mx-auto mb-4">
              <Sparkles className="h-6 w-6 text-[#ea580c]" />
            </div>
            <h1 className="text-2xl font-black text-zinc-950">Merchant Portal</h1>
            <p className="text-sm text-zinc-500 mt-2">
              Enter your email and password to access your dashboard.
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-5">
            {loginError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-650 text-xs font-semibold">
                {loginError}
              </div>
            )}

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
              className="w-full py-3.5 mt-2 glow-btn text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                'Sign In to Dashboard'
              )}
            </button>
          </form>

          <div className="mt-8 border-t border-zinc-100 pt-6 text-center">
            <p className="text-xs text-zinc-500 font-semibold">
              Don't have a merchant account?{' '}
              <Link href="/merchant/signup" className="text-[#ea580c] hover:underline font-extrabold">
                Apply now to start earning
              </Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-zinc-50 min-h-screen">
      {/* Header bar */}
      <div className="border-b border-zinc-200 bg-white py-4 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs px-2.5 py-1 rounded-md bg-orange-50 border border-orange-100 text-[#ea580c] font-bold uppercase tracking-wider">
              APPROVED MERCHANT
            </span>
            <h2 className="text-sm sm:text-base font-bold text-zinc-900">
              Storefront ID:{' '}
              <span className="text-[#ea580c] font-extrabold tracking-wide uppercase font-mono">{merchantData?.referral_code}</span>
            </h2>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100 transition-all text-xs text-zinc-600 hover:text-[#ea580c] font-bold cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Navigation Sidebar */}
          <div className="lg:col-span-1 flex flex-row lg:flex-col overflow-x-auto lg:overflow-visible gap-2 border-b lg:border-b-0 lg:border-r border-zinc-250 pb-4 lg:pb-0 lg:pr-6 whitespace-nowrap scrollbar-none">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-orange-50 border border-orange-100 text-[#ea580c] font-black'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              Overview
            </button>
            <button
              onClick={() => setActiveTab('storefront')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'storefront'
                  ? 'bg-orange-50 border border-orange-100 text-[#ea580c] font-black'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              Store Curation
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-orange-50 border border-orange-100 text-[#ea580c] font-black'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <CheckCircle className="h-4 w-4" />
              My Orders ({referredOrders.length})
            </button>
            <button
              onClick={() => setActiveTab('payouts')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'payouts'
                  ? 'bg-orange-50 border border-orange-100 text-[#ea580c] font-black'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
              }`}
            >
              <DollarSign className="h-4 w-4" />
              Payouts History
            </button>
          </div>

          {/* Content Pane */}
          <div className="lg:col-span-3">
            {/* 1. OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="flex flex-col gap-8">
                {/* Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  <div className="border border-zinc-200 p-6 rounded-3xl bg-white shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold uppercase block tracking-wider">Total Commission Earned</span>
                      <span className="text-2xl font-black text-zinc-950 mt-1 block">
                        Ksh {calculatedEarnings.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-12 w-12 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ea580c]">
                      <DollarSign className="h-6 w-6" />
                    </div>
                  </div>

                  <div className="border border-zinc-200 p-6 rounded-3xl bg-white shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold uppercase block tracking-wider">Eligible Payout Balance</span>
                      <span className="text-2xl font-black text-emerald-600 mt-1 block">
                        Ksh {pendingPayoutBalance.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                      <Clock className="h-6 w-6" />
                    </div>
                  </div>

                  <div className="border border-zinc-200 p-6 rounded-3xl bg-white shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold uppercase block tracking-wider">Store Referral Conversions</span>
                      <span className="text-2xl font-black text-zinc-950 mt-1 block">
                        {referredOrders.length} / {mockClicks} clicks
                      </span>
                      <span className="text-xs text-zinc-500 mt-1 block font-semibold">
                        Conversion Rate: <strong className="text-[#ea580c]">{conversionRate}%</strong>
                      </span>
                    </div>
                    <div className="h-12 w-12 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
                      <Users className="h-6 w-6" />
                    </div>
                  </div>
                </div>

                {/* Custom glowing Chart */}
                <div className="border border-zinc-200 p-6 sm:p-8 rounded-3xl bg-white shadow-sm">
                  <h3 className="text-sm font-extrabold text-zinc-900 mb-6 uppercase tracking-wider">Commission Earnings Trend (Last 7 Days)</h3>
                  
                  {/* Glowing SVG Line Chart */}
                  <div className="h-64 w-full relative">
                    <svg className="w-full h-full" viewBox="0 0 600 240" fill="none">
                      <defs>
                        <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ea580c" stopOpacity="0.25" />
                          <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                        </linearGradient>
                        <filter id="shadowFilter" x="-10%" y="-10%" width="120%" height="120%">
                          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#ea580c" floodOpacity="0.3" />
                        </filter>
                      </defs>

                      {/* Chart Grid Lines */}
                      <line x1="50" y1="30" x2="550" y2="30" stroke="rgba(0,0,0,0.03)" />
                      <line x1="50" y1="90" x2="550" y2="90" stroke="rgba(0,0,0,0.03)" />
                      <line x1="50" y1="150" x2="550" y2="150" stroke="rgba(0,0,0,0.03)" />
                      <line x1="50" y1="210" x2="550" y2="210" stroke="rgba(0,0,0,0.08)" />

                      {/* Y-axis values */}
                      <text x="25" y="34" fill="#a1a1aa" fontSize="10" fontWeight="700">3k</text>
                      <text x="25" y="94" fill="#a1a1aa" fontSize="10" fontWeight="700">2k</text>
                      <text x="25" y="154" fill="#a1a1aa" fontSize="10" fontWeight="700">1k</text>
                      <text x="25" y="214" fill="#a1a1aa" fontSize="10" fontWeight="700">0</text>

                      {/* Path Area */}
                      <path
                        d="M 50,210 L 133,180 L 216,210 L 299,150 L 382,90 L 465,120 L 550,60 L 550,210 Z"
                        fill="url(#chartGradient)"
                      />

                      {/* Chart Line */}
                      <path
                        d="M 50,210 L 133,180 L 216,210 L 299,150 L 382,90 L 465,120 L 550,60"
                        stroke="#ea580c"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        filter="url(#shadowFilter)"
                      />

                      {/* Data points */}
                      <circle cx="133" cy="180" r="4.5" fill="#ea580c" stroke="#ffffff" strokeWidth="1.5" />
                      <circle cx="299" cy="150" r="4.5" fill="#ea580c" stroke="#ffffff" strokeWidth="1.5" />
                      <circle cx="382" cy="90" r="4.5" fill="#ea580c" stroke="#ffffff" strokeWidth="1.5" />
                      <circle cx="465" cy="120" r="4.5" fill="#ea580c" stroke="#ffffff" strokeWidth="1.5" />
                      <circle cx="550" cy="60" r="4.5" fill="#ea580c" stroke="#ffffff" strokeWidth="1.5" />

                      {/* X-axis labels */}
                      <text x="50" y="235" fill="#71717a" fontSize="10" textAnchor="middle" fontWeight="600">07/09</text>
                      <text x="133" y="235" fill="#71717a" fontSize="10" textAnchor="middle" fontWeight="600">07/10</text>
                      <text x="216" y="235" fill="#71717a" fontSize="10" textAnchor="middle" fontWeight="600">07/11</text>
                      <text x="299" y="235" fill="#71717a" fontSize="10" textAnchor="middle" fontWeight="600">07/12</text>
                      <text x="382" y="235" fill="#71717a" fontSize="10" textAnchor="middle" fontWeight="600">07/13</text>
                      <text x="465" y="235" fill="#71717a" fontSize="10" textAnchor="middle" fontWeight="600">07/14</text>
                      <text x="550" y="235" fill="#ea580c" fontSize="10" textAnchor="middle" fontWeight="bold">Today</text>
                    </svg>
                  </div>
                </div>
              </div>
            )}

            {/* 2. STORE CURATION TAB */}
            {activeTab === 'storefront' && (
              <div className="flex flex-col gap-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-zinc-200 pb-6">
                  <div>
                    <h3 className="text-lg font-bold text-zinc-950">Curated Storefront Catalog</h3>
                    <p className="text-xs text-zinc-500 mt-1">
                      Choose which products to show in your store and get custom sharing links.
                    </p>
                  </div>
                  <input
                    type="text"
                    placeholder="Search products..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input-field w-full sm:w-60 text-sm bg-white"
                  />
                </div>

                <div className="flex flex-col gap-4">
                  {products
                    .filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .map((product) => {
                      const isCurated = curatedProductIds.includes(product.id);
                      const origin = typeof window !== 'undefined' ? window.location.origin : '';
                      const shareLink = `${origin}/p/${product.slug}?ref=${merchantData?.referral_code}`;
                      
                      return (
                        <div
                          key={product.id}
                          className={`border p-5 rounded-3xl flex flex-col md:flex-row gap-5 items-start md:items-center transition-all bg-white shadow-sm ${
                            isCurated ? 'border-[#ea580c] bg-orange-50/10' : 'border-zinc-200 opacity-80'
                          }`}
                        >
                          {/* Image */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={product.images[0]}
                            alt={product.name}
                            className="h-20 w-20 object-cover rounded-2xl bg-zinc-50 border border-zinc-200"
                          />

                          {/* Info */}
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="text-base font-extrabold text-zinc-900">{product.name}</h4>
                              <span className={`badge-stock badge-${product.stock_status}`}>
                                {product.stock_status.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-500 line-clamp-1 mb-2 font-medium">{product.description}</p>
                            
                            <div className="flex items-center gap-4 text-xs font-bold text-zinc-700">
                              <span>Selling Price: Ksh {product.selling_price.toLocaleString()}</span>
                              <span className="text-[#ea580c]">
                                Comm (10%): Ksh {(product.selling_price * 0.10).toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {/* Action area */}
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto self-stretch md:self-auto shrink-0 border-t md:border-t-0 border-zinc-100 pt-4 md:pt-0">
                            {/* Toggle store */}
                            <button
                              onClick={() => handleToggleCuration(product.id)}
                              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                isCurated
                                  ? 'bg-[#ea580c] text-white shadow-md'
                                  : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50 hover:text-zinc-900'
                              }`}
                            >
                              {isCurated ? 'Curated' : 'Add to Store'}
                            </button>

                            {/* Share actions */}
                            {isCurated && (
                              <div className="flex gap-2">
                                {/* Copy */}
                                <button
                                  onClick={() => handleCopyLink(product.slug, product.id)}
                                  className="flex-1 sm:flex-none p-2 rounded-lg border border-zinc-200 hover:bg-zinc-150 text-zinc-500 hover:text-[#ea580c] transition-all cursor-pointer bg-white"
                                  title="Copy Referral Link"
                                >
                                  {copiedId === product.id ? (
                                    <span className="text-[10px] text-emerald-600 font-bold px-1">Copied!</span>
                                  ) : (
                                    <Copy className="h-4 w-4" />
                                  )}
                                </button>
                                
                                {/* WhatsApp */}
                                <a
                                  href={`https://wa.me/?text=${encodeURIComponent(
                                    `Hey! Check out the ${product.name} on my store. Super high quality! Buy here: ${shareLink}`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex-1 sm:flex-none p-2 rounded-lg bg-[#25D366]/10 border border-[#25D366]/20 text-[#25D366] hover:bg-[#25D366]/20 transition-all flex items-center justify-center cursor-pointer"
                                  title="Share on WhatsApp"
                                >
                                  <MessageSquare className="h-4 w-4" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 3. REFERRED ORDERS TAB */}
            {activeTab === 'orders' && (
              <div className="flex flex-col gap-6">
                <div>
                  <h3 className="text-lg font-bold text-zinc-950">Referred Sales Orders</h3>
                  <p className="text-xs text-zinc-500 mt-1">
                    Live orders referred using your code. Commissions are paid out once orders are marked 'delivered'.
                  </p>
                </div>

                {referredOrders.length === 0 ? (
                  <div className="border border-zinc-200 p-12 text-center rounded-3xl bg-white shadow-sm">
                    <ShoppingBag className="h-10 w-10 text-zinc-400 mx-auto mb-3" />
                    <p className="text-sm text-zinc-500 font-bold">No referred orders yet.</p>
                    <p className="text-xs text-zinc-400 mt-1">
                      Share products in the curation tab to start earning commissions.
                    </p>
                  </div>
                ) : (
                  <div className="border border-zinc-200 overflow-hidden rounded-3xl bg-white shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm text-zinc-655">
                        <thead className="bg-zinc-50 text-xs font-bold text-zinc-950 uppercase border-b border-zinc-200">
                          <tr>
                            <th className="px-6 py-4">Order ID</th>
                            <th className="px-6 py-4">Product Name</th>
                            <th className="px-6 py-4">Total Amount</th>
                            <th className="px-6 py-4">My Comm</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {referredOrders.map((order) => {
                            const product = products.find((p) => p.id === order.product_id);
                            return (
                              <tr key={order.id} className="hover:bg-zinc-50/50 transition-all">
                                <td className="px-6 py-4 font-mono font-bold text-zinc-900 uppercase text-xs">
                                  {order.id}
                                </td>
                                <td className="px-6 py-4 text-zinc-950 font-bold">
                                  {product ? product.name : 'Unknown Product'}
                                </td>
                                <td className="px-6 py-4 font-semibold text-zinc-800">
                                  Ksh {order.amount.toLocaleString()}
                                </td>
                                <td className="px-6 py-4 font-extrabold text-[#ea580c]">
                                  Ksh {(order.amount * 0.10).toLocaleString()}
                                </td>
                                <td className="px-6 py-4">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                      order.status === 'delivered'
                                        ? 'bg-emerald-55 border border-emerald-100 text-emerald-700'
                                        : order.status === 'paid'
                                        ? 'bg-blue-50 border border-blue-100 text-blue-700'
                                        : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                                    }`}
                                  >
                                    {order.status.replace('_', ' ')}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-xs font-semibold text-zinc-500">
                                  {new Date(order.created_at).toLocaleDateString()}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. PAYOUTS TAB */}
            {activeTab === 'payouts' && (
              <div className="flex flex-col gap-6">
                <div>
                  <h3 className="text-lg font-bold text-zinc-950">Payout Transactions</h3>
                  <p className="text-xs text-zinc-500 mt-1">
                    History of commission payouts disbursed to your registered M-Pesa phone.
                  </p>
                </div>

                {/* Mock Payouts */}
                <div className="border border-zinc-200 p-6 rounded-3xl bg-white shadow-sm flex flex-col gap-4">
                  <div className="flex justify-between items-center border-b border-zinc-100 pb-4">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold block uppercase tracking-wider">PAID VIA MPESA TILL</span>
                      <h4 className="text-sm font-extrabold text-zinc-900 mt-0.5 font-mono">TRX: QHZ819A2BC</h4>
                    </div>
                    <span className="text-base font-black text-emerald-600">Ksh 1,800.00</span>
                  </div>
                  <div className="flex flex-col sm:flex-row justify-between text-xs text-zinc-500 font-semibold gap-2">
                    <span>Paid to phone: +2547****123</span>
                    <span>Date: 2026-07-12 14:32</span>
                  </div>
                </div>

                <div className="border border-zinc-200 p-6 rounded-3xl bg-white shadow-sm flex flex-col gap-4 opacity-75">
                  <div className="flex justify-between items-center border-b border-zinc-100 pb-4">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold block uppercase tracking-wider">PAID VIA MPESA TILL</span>
                      <h4 className="text-sm font-extrabold text-zinc-900 mt-0.5 font-mono">TRX: PGA102M9SD</h4>
                    </div>
                    <span className="text-base font-black text-emerald-600">Ksh 1,200.00</span>
                  </div>
                  <div className="flex flex-col sm:flex-row justify-between text-xs text-zinc-500 font-semibold gap-2">
                    <span>Paid to phone: +2547****123</span>
                    <span>Date: 2026-07-05 10:15</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
