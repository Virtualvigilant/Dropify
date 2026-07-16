'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getProducts, getCategories, getCuratedProductIds, getMerchantByReferralCode } from '@/lib/db';
import { Product, Category } from '@/lib/mock-data';
import { getActiveReferral, clearReferral } from '@/lib/referral';
import { Star, Plus, ShieldCheck, Truck, RotateCcw, Headphones, ArrowRight } from 'lucide-react';

const categoryImages: Record<string, string> = {
  'earphones': 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=300&h=300&fit=crop&q=80',
  'men-shoes': 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=300&h=300&fit=crop&q=80',
  'personal-care': 'https://images.unsplash.com/photo-1608248597481-496100c80836?w=300&h=300&fit=crop&q=80',
  'women-bags': 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=300&h=300&fit=crop&q=80',
  'appliances': 'https://images.unsplash.com/photo-1574269909862-7e1d70bb8078?w=300&h=300&fit=crop&q=80',
  'phones': 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=300&h=300&fit=crop&q=80',
  'women-accessories': 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=300&h=300&fit=crop&q=80',
  'kitchen': 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=300&h=300&fit=crop&q=80',
  'refurbished-phones': 'https://images.unsplash.com/photo-1565849906461-0e443307986c?w=300&h=300&fit=crop&q=80',
  'laptops-tablets': 'https://images.unsplash.com/photo-1496181130204-7552cc14ac1a?w=300&h=300&fit=crop&q=80',
  'smartwatches': 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=300&h=300&fit=crop&q=80',
  'beauty': 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=300&h=300&fit=crop&q=80',
  'home': 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=300&h=300&fit=crop&q=80',
  'health-care': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=300&h=300&fit=crop&q=80',
  'tvs': 'https://images.unsplash.com/photo-1593305841991-05c297ba4575?w=300&h=300&fit=crop&q=80',
  'wigs-and-tools': 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=300&h=300&fit=crop&q=80',
  'women-shoes': 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=300&h=300&fit=crop&q=80',
  'women-clothes': 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=300&h=300&fit=crop&q=80',
  'men-accessories': 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=300&h=300&fit=crop&q=80',
  'men-clothes': 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=300&h=300&fit=crop&q=80'
};

const getCategoryImage = (slug: string, index: number): string => {
  return categoryImages[slug] || [
    'https://images.unsplash.com/photo-1542496658-e33a6d0d50f6?w=300&q=80', // Watch
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300&q=80', // Headphones
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&q=80', // Shoes/Gear
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=300&q=80', // Electronics
    'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=300&q=80', // Sunglasses
    'https://images.unsplash.com/photo-1527719327859-c6ce80353573?w=300&q=80', // Fashion
  ][index % 6];
};

export default function MarketplaceHome() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('default');
  const [activeRef, setActiveRef] = useState<{ code: string; merchantId: string } | null>(null);
  const [curatedIds, setCuratedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Load data
  useEffect(() => {
    async function loadData() {
      try {
        const [loadedProducts, loadedCategories] = await Promise.all([
          getProducts(),
          getCategories(),
        ]);
        setProducts(loadedProducts);
        setCategories(loadedCategories);

        // Check for active referral code and load curated product IDs
        const ref = getActiveReferral();
        if (ref) {
          // Verify merchant is still approved and active in the database
          const merchant = await getMerchantByReferralCode(ref.code);
          if (merchant) {
            setActiveRef(ref);
            const ids = await getCuratedProductIds(ref.merchantId);
            setCuratedIds(ids);
          } else {
            // Stale or unapproved merchant - clear the cookies/storage
            clearReferral();
            setActiveRef(null);
          }
        }
      } catch (err) {
        console.error('Failed to load marketplace data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Filter & Sort Products
  const filteredProducts = products
    .filter((product) => {
      // If shopping via merchant link, only show items curated by that merchant
      // (or show all if they haven't curated any items yet, to avoid showing empty store)
      const isCuratedByMerchant =
        !activeRef || curatedIds.length === 0 || curatedIds.includes(product.id);

      const matchesCategory =
        selectedCategory === 'all' || product.category_id === selectedCategory;
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.description.toLowerCase().includes(searchQuery.toLowerCase());
      
      return isCuratedByMerchant && matchesCategory && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'price-low') {
        return a.selling_price - b.selling_price;
      }
      if (sortBy === 'price-high') {
        return b.selling_price - a.selling_price;
      }
      return 0; // default order
    });

  return (
    <div className="flex-1 bg-white">
      {/* Referral Banner */}
      {activeRef && (
        <div className="bg-[#fff7ed] border-b border-orange-200 py-3 px-4 text-center">
          <div className="mx-auto max-w-7xl flex items-center justify-center gap-2 text-xs sm:text-sm">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-orange-600 animate-ping"></span>
            <span className="text-orange-950 font-semibold">
              You are shopping {activeRef.code ? `via store link: ` : 'referred store'}
              <strong className="text-white bg-[#ea580c] px-2.5 py-0.5 ml-1.5 rounded font-black uppercase tracking-wider border border-orange-600/20">
                {activeRef.code}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative bg-[#f8f9fa] py-16 lg:py-24 px-4 overflow-hidden border-b border-zinc-200">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Left Side */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <span className="text-xs font-bold tracking-widest text-[#ea580c] uppercase">
              Trending Now
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-zinc-900 leading-tight">
              Discover Products<br />You'll Love
            </h1>
            <p className="text-zinc-600 text-sm sm:text-base max-w-md leading-relaxed">
              Shop the latest trending products curated for modern lifestyles.
            </p>

            <div className="flex gap-4 items-center">
              <a
                href="#catalog"
                className="px-8 py-3.5 glow-btn text-sm flex items-center gap-1 cursor-pointer"
              >
                Shop Now <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/merchant/signup"
                className="px-6 py-3.5 outline-btn text-sm cursor-pointer"
              >
                Explore Collection
              </Link>
            </div>

            {/* Customer Proof */}
            <div className="flex items-center gap-3 mt-6 border-t border-zinc-200 pt-6">
              <div className="flex -space-x-2">
                {[
                  'photo-1534528741775-53994a69daeb',
                  'photo-1507003211169-0a1dd7228f2d',
                  'photo-1494790108377-be9c29b29330',
                  'photo-1500648767791-00dcc994a43e'
                ].map((id, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={i}
                    src={`https://images.unsplash.com/${id}?w=100&h=100&fit=crop&crop=faces`}
                    alt="User avatar"
                    className="h-8 w-8 rounded-full border-2 border-white object-cover"
                  />
                ))}
              </div>
              <span className="text-xs text-zinc-500 font-semibold">
                Loved by <strong className="text-zinc-900">50,000+</strong> customers countrywide
              </span>
            </div>
          </div>

          {/* Right Side Image Collage */}
          <div className="lg:col-span-7 relative flex justify-center items-center">
            <div className="absolute inset-0 bg-gradient-to-tr from-orange-500/5 to-purple-500/5 rounded-[2.5rem] -z-10 blur-xl"></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hero_collage.png"
              alt="Dropify E-commerce Banner"
              className="w-full max-w-2xl rounded-[2.5rem] shadow-xl border border-zinc-200 object-cover"
            />
          </div>

        </div>
      </section>

      {/* Trust Badges */}
      <section className="bg-white border-b border-zinc-200 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="flex items-center gap-3">
            <Truck className="h-6 w-6 text-[#ea580c]" />
            <div>
              <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Free Shipping</h4>
              <p className="text-[10px] text-zinc-500 mt-0.5">On orders over Ksh 5,000</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-[#ea580c]" />
            <div>
              <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Secure Payments</h4>
              <p className="text-[10px] text-zinc-500 mt-0.5">100% Secure via M-Pesa</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <RotateCcw className="h-6 w-6 text-[#ea580c]" />
            <div>
              <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Easy Returns</h4>
              <p className="text-[10px] text-zinc-500 mt-0.5">30-day return policy</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Headphones className="h-6 w-6 text-[#ea580c]" />
            <div>
              <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">24/7 Support</h4>
              <p className="text-[10px] text-zinc-500 mt-0.5">Always here to help you</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="bg-white py-16 border-b border-zinc-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-lg font-black text-zinc-900 uppercase tracking-wider">Shop by Categories</h2>
            <span className="text-xs text-zinc-500 hover:text-[#ea580c] font-semibold cursor-pointer">
              View All Categories →
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
            {categories.map((cat, idx) => {
              const illustration = getCategoryImage(cat.slug, idx);

              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    const elem = document.getElementById('catalog');
                    elem?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`group flex flex-col items-center bg-white border rounded-3xl p-5 hover:border-[#ea580c] hover:shadow-md transition-all cursor-pointer ${
                    selectedCategory === cat.id ? 'border-[#ea580c] ring-2 ring-[#ea580c]/10' : 'border-zinc-200'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={illustration}
                    alt={cat.name}
                    className="h-20 w-20 rounded-2xl object-cover bg-zinc-50 border border-zinc-100 mb-3 group-hover:scale-105 transition-transform"
                  />
                  <span className="text-xs font-bold text-zinc-800 tracking-wide text-center">
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Catalog Area */}
      <section id="catalog" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-lg font-black text-zinc-900 uppercase tracking-wider">New Arrivals</h2>
          <span className="text-xs text-zinc-500 hover:text-[#ea580c] font-semibold cursor-pointer">
            View All New Arrivals →
          </span>
        </div>

        {/* Filters and Search Bar */}
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between border-b border-zinc-200 pb-8 mb-10">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-5 py-2.5 text-xs font-bold rounded-full transition-all cursor-pointer border ${
                selectedCategory === 'all'
                  ? 'bg-[#09090b] text-white border-[#09090b] shadow-md'
                  : 'bg-white text-zinc-500 hover:text-zinc-950 border-zinc-200'
              }`}
            >
              All Products
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-5 py-2.5 text-xs font-bold rounded-full transition-all whitespace-nowrap cursor-pointer border ${
                  selectedCategory === cat.id
                    ? 'bg-[#09090b] text-white border-[#09090b] shadow-md'
                    : 'bg-white text-zinc-500 hover:text-zinc-950 border-zinc-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Search and Sort */}
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field w-full sm:w-64 text-sm"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-field bg-white pr-8 text-sm border-zinc-200"
            >
              <option value="default">Default Sort</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="glass-card overflow-hidden h-[400px] flex flex-col bg-white border border-zinc-200">
                <div className="h-56 shimmer"></div>
                <div className="p-6 flex-1 flex flex-col gap-3">
                  <div className="h-5 w-3/4 bg-zinc-100 rounded shimmer"></div>
                  <div className="h-4 w-1/2 bg-zinc-100 rounded shimmer"></div>
                  <div className="mt-auto h-10 w-full bg-zinc-100 rounded-xl shimmer"></div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-base text-zinc-400">No products found matching your criteria.</p>
          </div>
        ) : (
          /* Products Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {filteredProducts.map((product) => (
              <div key={product.id} className="glass-card overflow-hidden flex flex-col h-full bg-white border border-zinc-200 rounded-[1.8rem] relative">
                {/* Product Image */}
                <Link href={`/p/${product.slug}`} className="block relative h-56 overflow-hidden bg-zinc-50 border-b border-zinc-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-102"
                  />
                  
                  {/* Promotion badges */}
                  <div className="absolute top-4 left-4 flex flex-col gap-1.5">
                    {product.stock_status === 'out_of_stock' ? (
                      <span className="text-[9px] font-extrabold uppercase bg-red-600 text-white px-2.5 py-1 rounded-lg">
                        Sold Out
                      </span>
                    ) : (
                      <span className="text-[9px] font-extrabold uppercase bg-[#ea580c] text-white px-2.5 py-1 rounded-lg">
                        Trending
                      </span>
                    )}
                    {product.delivery_time === '10-25 working days' && (
                      <span className="text-[9px] font-extrabold uppercase bg-blue-600 text-white px-2.5 py-1 rounded-lg flex items-center gap-0.5 shadow-sm">
                        🌐 Overseas
                      </span>
                    )}
                  </div>
                </Link>

                {/* Details */}
                <div className="p-6 flex-1 flex flex-col">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5">
                    {categories.find((c) => c.id === product.category_id)?.name || 'Category'}
                  </span>
                  
                  <Link href={`/p/${product.slug}`} className="hover:text-[#ea580c] transition-colors">
                    <h3 className="text-sm font-extrabold text-zinc-950 line-clamp-1 mb-1.5">
                      {product.name}
                    </h3>
                  </Link>
                  
                  {/* Rating Stars (Mock values matching reference layout) */}
                  <div className="flex items-center gap-0.5 mb-3">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="h-3 w-3 fill-amber-400 text-amber-400" />
                    ))}
                    <span className="text-[10px] font-semibold text-zinc-400 ml-1.5">(4.9)</span>
                  </div>

                  <p className="text-xs text-zinc-500 line-clamp-2 mb-6 flex-1">
                    {product.description}
                  </p>

                  <div className="mt-auto pt-4 border-t border-zinc-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold block uppercase tracking-wider">Price</span>
                      <span className="text-base font-extrabold text-zinc-900">
                        Ksh {product.selling_price.toLocaleString()}
                      </span>
                    </div>
                    
                    <Link
                      href={`/p/${product.slug}`}
                      className="h-9 w-9 rounded-full bg-[#09090b] hover:bg-[#ea580c] text-white flex items-center justify-center transition-colors cursor-pointer shadow-sm hover:shadow"
                    >
                      <Plus className="h-4.5 w-4.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Promo Section */}
      <section className="bg-white py-16 border-t border-zinc-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Left Banner */}
          <div className="bg-gradient-to-r from-orange-500 to-red-600 rounded-[2rem] p-8 sm:p-10 relative overflow-hidden flex flex-col justify-between h-64 text-white shadow-lg">
            <div className="absolute top-0 right-0 -z-10 h-full w-1/2 opacity-20 bg-cover" style={{ backgroundImage: `url('https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80')` }}></div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest bg-white/20 px-2.5 py-1 rounded-full">Flash Sale</span>
              <h3 className="text-2xl font-black mt-4 leading-tight">Up To 70% Off<br />All Sports Gear</h3>
            </div>
            <div className="flex gap-4 items-center">
              <span className="text-2xl font-black font-mono">02 : 15 : 45 : 30</span>
              <a href="#catalog" className="px-5 py-2.5 rounded-xl bg-white text-zinc-950 font-bold text-xs hover:bg-zinc-100 cursor-pointer">
                Shop Sale
              </a>
            </div>
          </div>

          {/* Right Banner */}
          <div className="bg-[#09090b] rounded-[2rem] p-8 sm:p-10 relative overflow-hidden flex flex-col justify-between h-64 text-white shadow-lg">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest bg-white/10 px-2.5 py-1 rounded-full">New Collection</span>
              <h3 className="text-2xl font-black mt-4 leading-tight">Summer 2025<br />Curated Outfits</h3>
            </div>
            <div>
              <a href="#catalog" className="px-5 py-2.5 rounded-xl bg-white text-zinc-950 font-bold text-xs hover:bg-zinc-100 cursor-pointer">
                Shop Collection
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
