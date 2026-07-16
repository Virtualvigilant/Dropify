'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { getProductBySlug } from '@/lib/db';
import { Product } from '@/lib/mock-data';
import { getActiveReferral } from '@/lib/referral';
import { Star, Truck, ShieldCheck, ShoppingBag, ArrowLeft } from 'lucide-react';
import { addToCart } from '@/lib/cart';

export default function ProductDetailPage() {
  const router = useRouter();
  const params = useParams();
  const slug = params.slug as string;

  const [product, setProduct] = useState<Product | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [activeRef, setActiveRef] = useState<{ code: string; merchantId: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  const handleAddToCart = () => {
    if (!product) return;
    addToCart({
      productId: product.id,
      name: product.name,
      price: Number(product.selling_price),
      image: product.images[0] || '',
      deliveryTime: product.delivery_time,
    }, quantity);
    
    setAddedFeedback(true);
    setTimeout(() => {
      setAddedFeedback(false);
    }, 2000);
  };

  useEffect(() => {
    async function loadProduct() {
      try {
        const data = await getProductBySlug(slug);
        setProduct(data);
      } catch (err) {
        console.error('Failed to load product detail:', err);
      } finally {
        setLoading(false);
      }
    }
    if (slug) {
      loadProduct();
    }

    // Check if there is an active referral code
    const ref = getActiveReferral();
    if (ref) {
      setActiveRef(ref);
    }
  }, [slug]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white py-20">
        <div className="text-center">
          <div className="h-10 w-10 border-4 border-[#ea580c] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-zinc-500 text-sm font-semibold">Loading product details...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white py-20 px-4">
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-black text-zinc-900 mb-2">Product Not Found</h2>
          <p className="text-zinc-500 text-sm mb-6">
            The product you are looking for might have been removed or is temporarily unavailable.
          </p>
          <Link href="/" className="inline-flex items-center justify-center px-6 py-3 glow-btn text-sm">
            Back to Marketplace
          </Link>
        </div>
      </div>
    );
  }

  const handleCheckoutRedirect = () => {
    router.push(`/checkout?product=${product.id}&quantity=${quantity}`);
  };

  const formattedStock = product.stock_status.replace('_', ' ');

  return (
    <div className="flex-1 bg-white py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs sm:text-sm text-zinc-500 mb-8 border-b border-zinc-100 pb-4">
          <Link href="/" className="hover:text-[#ea580c] font-semibold transition-colors flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Marketplace
          </Link>
          <span>/</span>
          <span className="text-zinc-800 font-bold line-clamp-1">{product.name}</span>
        </div>

        {/* Main Product Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          
          {/* Product Image Panel (Left Column) */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="border border-zinc-200 p-4 rounded-[2rem] overflow-hidden bg-zinc-50 flex items-center justify-center shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={product.images && product.images[activeImageIndex] ? product.images[activeImageIndex] : (product.images && product.images[0] ? product.images[0] : '')}
                alt={product.name}
                className="w-full h-auto max-h-[500px] object-cover rounded-[1.5rem] transition-transform duration-300 hover:scale-[1.01]"
              />
            </div>
            
            {/* Thumbnails list */}
            {product.images && product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto py-2 whitespace-nowrap scrollbar-none">
                {product.images.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setActiveImageIndex(index)}
                    className={`relative w-20 h-20 rounded-2xl overflow-hidden border-2 bg-zinc-50 shrink-0 transition-all cursor-pointer ${
                      activeImageIndex === index
                        ? 'border-[#ea580c] shadow-sm'
                        : 'border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img}
                      alt={`Thumbnail ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info Panel (Right Column) */}
          <div className="lg:col-span-6 flex flex-col h-full justify-between">
            <div>
              {/* Stock Status Badge */}
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className={`badge-stock badge-${product.stock_status}`}>
                  {formattedStock}
                </span>
                {product.delivery_time === '10-25 working days' && (
                  <span className="text-xs text-blue-700 font-bold flex items-center gap-1 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full uppercase tracking-wider">
                    <span>🌐</span> Overseas Shipment
                  </span>
                )}
                {activeRef && (
                  <span className="text-xs text-orange-700 font-bold flex items-center gap-1 bg-orange-50 border border-orange-200 px-3 py-1 rounded-full uppercase tracking-wider">
                    <span>🔗</span> Store Link: {activeRef.code}
                  </span>
                )}
              </div>

              {/* Title & Price */}
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-zinc-950 tracking-tight leading-tight mb-4">
                {product.name}
              </h1>

              {/* Ratings */}
              <div className="flex items-center gap-0.5 mb-6">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="h-4.5 w-4.5 fill-amber-400 text-amber-400" />
                ))}
                <span className="text-xs font-bold text-zinc-500 ml-2">(4.9 out of 5 stars) | 128 Reviews</span>
              </div>

              <div className="flex items-baseline gap-3 mb-6 pb-6 border-b border-zinc-100">
                <span className="text-3xl font-black text-zinc-900">
                  Ksh {product.selling_price.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-zinc-500">M-Pesa payment on checkout</span>
              </div>

              {/* Description */}
              <div className="mb-8">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3">
                  Description
                </h3>
                <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                  {product.description}
                </p>
              </div>

              {/* Purchase Box */}
              {product.stock_status !== 'out_of_stock' ? (
                <div className="bg-[#f8f9fa] p-6 border border-zinc-200 rounded-3xl mb-8">
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div>
                      <span className="text-xs font-bold text-zinc-500 block mb-2 uppercase tracking-wider">Quantity</span>
                      <div className="flex items-center bg-white border border-zinc-200 rounded-xl p-1 w-max shadow-sm">
                        <button
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-all font-bold text-base cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-12 text-center text-zinc-900 font-extrabold text-sm">
                          {quantity}
                        </span>
                        <button
                          onClick={() => setQuantity(quantity + 1)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-all font-bold text-base cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold text-zinc-500 block uppercase tracking-wider">Total Price</span>
                      <span className="text-2xl font-black text-[#ea580c]">
                        Ksh {(product.selling_price * quantity).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="flex-1 py-4 border-zinc-200 hover:border-zinc-300 border text-zinc-950 font-bold bg-white text-base flex items-center justify-center gap-2 rounded-2xl cursor-pointer hover:bg-zinc-50 transition-all"
                    >
                      <ShoppingBag className="h-5 w-5 text-[#ea580c]" />
                      {addedFeedback ? 'Added to Cart ✓' : 'Add to Cart'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCheckoutRedirect}
                      className="flex-1 py-4 glow-btn text-base flex items-center justify-center gap-2 cursor-pointer"
                    >
                      Buy Now
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-red-500/5 border border-red-500/20 p-4 rounded-2xl text-center text-red-600 text-sm font-bold mb-8">
                  This product is currently out of stock.
                </div>
              )}
            </div>

            {/* Visual Trust Indicators */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-zinc-100 pt-8">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ea580c] shrink-0">
                  <Truck className="h-5 w-5" />
                </div>
                {product.delivery_time === '10-25 working days' ? (
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Overseas Shipment</h4>
                    <p className="text-[10px] text-zinc-500 mt-0.5">Delivered in 10-25 working days.</p>
                  </div>
                ) : (
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Same-Day Delivery</h4>
                    <p className="text-[10px] text-zinc-500 mt-0.5">Same-day delivery around Nakuru.</p>
                  </div>
                )}
              </div>
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ea580c] shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">M-Pesa Checkout</h4>
                  <p className="text-[10px] text-zinc-500 mt-0.5">Instant secure payment push via Daraja.</p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
