'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getOrdersByPhone, getProducts } from '@/lib/db';
import { Order, Product } from '@/lib/mock-data';
import { Star, Package, MapPin, Calendar, Clock } from 'lucide-react';

const STATUS_STEPS = [
  { key: 'pending_payment', label: 'Order Placed', desc: 'Awaiting payment confirmation' },
  { key: 'paid', label: 'Payment Confirmed', desc: 'Processed via M-Pesa' },
  { key: 'sourcing', label: 'Sourcing Item', desc: 'Picking from supplier warehouse' },
  { key: 'out_for_delivery', label: 'Out for Delivery', desc: 'Dispatched with logistics rider' },
  { key: 'delivered', label: 'Delivered', desc: 'Successfully completed' },
];

function TrackContent() {
  const searchParams = useSearchParams();
  const phoneParam = searchParams.get('phone') || '';

  const [phone, setPhone] = useState<string>(phoneParam);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    async function loadProducts() {
      try {
        const data = await getProducts();
        setProducts(data);
      } catch (err) {
        console.error('Error loading products for tracking view:', err);
      }
    }
    loadProducts();

    if (phoneParam) {
      handleLookup(phoneParam);
    }
  }, [phoneParam]);

  const handleLookup = async (phoneToLookup: string) => {
    if (!phoneToLookup) return;
    setLoading(true);
    setHasSearched(true);

    try {
      // Fetch from Supabase / DB helper
      let fetchedOrders = await getOrdersByPhone(phoneToLookup);

      // Sort by newest
      fetchedOrders.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setOrders(fetchedOrders);
    } catch (err) {
      console.error('Error tracking orders:', err);
    } finally {
      setLoading(false);
    }
  };

  const getProductInfo = (productId: string) => {
    return products.find((p) => p.id === productId);
  };

  const getStatusStepIndex = (status: string) => {
    if (status === 'cancelled' || status === 'refunded') return -1;
    return STATUS_STEPS.findIndex((step) => step.key === status);
  };

  return (
    <div className="flex-1 bg-white py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-black text-zinc-950 tracking-tight mb-8">
          Track Your Delivery
        </h1>

        {/* Search Panel */}
        <div className="border border-zinc-200 p-6 rounded-3xl mb-8 bg-[#f8f9fa] shadow-sm">
          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
            Enter Customer Phone Number
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="tel"
              placeholder="e.g. 0712345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-field flex-1 text-sm"
            />
            <button
              onClick={() => handleLookup(phone)}
              disabled={loading || !phone}
              className="glow-btn px-8 py-3 shrink-0 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-sm"
            >
              {loading ? (
                <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                'Track Status'
              )}
            </button>
          </div>
        </div>

        {/* Results Section */}
        {hasSearched && (
          <div className="flex flex-col gap-8">
            {orders.length === 0 ? (
              <div className="border border-zinc-200 p-12 text-center rounded-3xl bg-white shadow-sm">
                <p className="text-base text-zinc-500 mb-2 font-bold">No orders found for this phone number.</p>
                <p className="text-xs text-zinc-400">
                  Double check the number or place a new order on the marketplace.
                </p>
              </div>
            ) : (
              orders.map((order) => {
                const product = getProductInfo(order.product_id);
                const stepIndex = getStatusStepIndex(order.status);
                
                return (
                  <div key={order.id} className="border border-zinc-200 p-6 sm:p-8 rounded-[2rem] bg-white shadow-sm">
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5 mb-6">
                      <div>
                        <span className="text-[10px] text-zinc-400 uppercase font-bold block">Order Reference</span>
                        <h3 className="text-base font-black text-zinc-900 uppercase font-mono">{order.id}</h3>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {order.mpesa_receipt && (
                          <span className="text-xs bg-emerald-50 border border-emerald-100 text-emerald-600 px-3 py-1 rounded-full font-bold flex items-center gap-1 uppercase tracking-wider">
                            <span>💸</span> M-Pesa: {order.mpesa_receipt}
                          </span>
                        )}
                        <span className="text-xs bg-zinc-100 border border-zinc-200 text-zinc-600 px-3 py-1 rounded-full font-semibold flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" /> Placed: {new Date(order.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {/* Product row */}
                    <div className="flex items-start gap-4 mb-8 bg-zinc-50 p-4 rounded-2xl border border-zinc-100">
                      {product && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="h-16 w-16 object-cover rounded-xl bg-white border border-zinc-200"
                        />
                      )}
                      <div>
                        <h4 className="text-sm font-extrabold text-zinc-900">
                          {product ? product.name : 'Unknown Product'}
                        </h4>
                        <p className="text-xs text-zinc-500 mt-1">
                          Quantity: {order.quantity} | Total: <strong className="text-[#ea580c]">Ksh {order.amount.toLocaleString()}</strong>
                        </p>
                        <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1 font-semibold">
                          <MapPin className="h-3 w-3 text-zinc-400" /> Delivery: {order.delivery_address}
                        </p>
                      </div>
                    </div>

                    {/* Stepper Timeline */}
                    {stepIndex !== -1 ? (
                      <div className="relative mt-8">
                        {/* Track line (behind pills) */}
                        <div className="absolute top-4 left-4 right-4 h-0.5 bg-zinc-200 -z-10 hidden md:block">
                          <div
                            className="h-full bg-[#ea580c] transition-all duration-500"
                            style={{ width: `${(stepIndex / (STATUS_STEPS.length - 1)) * 100}%` }}
                          ></div>
                        </div>

                        {/* Steps grid */}
                        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 md:gap-2">
                          {STATUS_STEPS.map((step, idx) => {
                            const isCompleted = idx <= stepIndex;
                            const isCurrent = idx === stepIndex;
                            
                            return (
                              <div key={step.key} className="flex md:flex-col items-start md:items-center text-left md:text-center gap-4 md:gap-3">
                                {/* Dot indicator */}
                                <div
                                  className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold border transition-all shrink-0 ${
                                    isCompleted
                                      ? 'bg-[#ea580c] border-[#ea580c] text-white shadow-md shadow-orange-500/20'
                                      : 'bg-zinc-50 border-zinc-200 text-zinc-400'
                                  } ${isCurrent ? 'ring-2 ring-[#ea580c] ring-offset-4 ring-offset-white' : ''}`}
                                >
                                  {isCompleted && !isCurrent ? '✓' : idx + 1}
                                </div>

                                {/* Step Label */}
                                <div>
                                  <h5
                                    className={`text-xs font-bold transition-colors ${
                                      isCompleted ? 'text-zinc-900' : 'text-zinc-400'
                                    }`}
                                  >
                                    {step.label}
                                  </h5>
                                  <p className="text-[10px] text-zinc-400 mt-0.5 max-w-[140px] md:mx-auto">
                                    {step.desc}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      /* Cancelled / Refunded State */
                      <div className="bg-red-50 border border-red-100 p-4 rounded-xl text-center">
                        <span className="text-red-600 font-bold uppercase text-sm">
                          Order Status: {order.status}
                        </span>
                        <p className="text-xs text-red-500 mt-1 font-medium">
                          This order was marked as {order.status}. If you believe this is an error, please reach out to customer support.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center bg-white py-20">
        <p className="text-zinc-500 text-sm font-semibold">Loading order tracker...</p>
      </div>
    }>
      <TrackContent />
    </Suspense>
  );
}
