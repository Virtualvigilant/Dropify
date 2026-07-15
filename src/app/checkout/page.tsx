'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getProductById, createOrder, isSupabaseConfigured } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { Product, Order } from '@/lib/mock-data';
import { getActiveReferral } from '@/lib/referral';

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const productId = searchParams.get('product') || '';
  const quantityParam = searchParams.get('quantity') || '1';

  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState<number>(parseInt(quantityParam, 10));
  const [loading, setLoading] = useState<boolean>(true);
  const [activeRef, setActiveRef] = useState<{ code: string; merchantId: string } | null>(null);

  // Form states
  const [name, setName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Simulated STK Push state
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [mpesaPin, setMpesaPin] = useState<string>('');
  const [simulatedOrder, setSimulatedOrder] = useState<Order | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<boolean>(false);

  useEffect(() => {
    async function loadCheckoutData() {
      if (!productId) {
        setLoading(false);
        return;
      }
      try {
        const data = await getProductById(productId);
        setProduct(data);
      } catch (err) {
        console.error('Error loading checkout product:', err);
      } finally {
        setLoading(false);
      }
    }

    loadCheckoutData();
    const ref = getActiveReferral();
    if (ref) {
      setActiveRef(ref);
    }
  }, [productId]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#09090b] py-20">
        <div className="text-center">
          <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-zinc-400">Preparing checkout...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#09090b] py-20 px-4">
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-bold text-white mb-2">No Product Selected</h2>
          <p className="text-zinc-400 mb-6">
            Please choose a product from the marketplace to checkout.
          </p>
          <Link href="/" className="inline-flex items-center justify-center px-5 py-2.5 glow-btn">
            Go to Marketplace
          </Link>
        </div>
      </div>
    );
  }

  const totalAmount = product.selling_price * quantity;

  // Handle Form Submission
  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone || !address) {
      alert('Please fill in all checkout fields.');
      return;
    }

    setIsSubmitting(true);

    const orderData = {
      product_id: product.id,
      customer_name: name,
      customer_phone: phone,
      delivery_address: address,
      quantity: quantity,
      amount: totalAmount,
      merchant_id: activeRef ? activeRef.merchantId : null,
      referral_code_used: activeRef ? activeRef.code : null,
    };

    try {
      const order = await createOrder(orderData);
      if (order) {
        setSimulatedOrder(order);
        // Save to local storage for order tracking lookup fallback
        const existingOrders = JSON.parse(localStorage.getItem('demo_orders') || '[]');
        localStorage.setItem('demo_orders', JSON.stringify([order, ...existingOrders]));

        // Check if using Supabase or Mock
        const isDb =
          process.env.NEXT_PUBLIC_SUPABASE_URL &&
          process.env.NEXT_PUBLIC_SUPABASE_URL !== 'your-supabase-project-url';

        if (isDb) {
          // Trigger actual Daraja Push via API endpoint
          try {
            const response = await fetch('/api/payment/stkpush', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: order.id,
                phoneNumber: phone,
                amount: totalAmount,
              }),
            });
            const result = await response.json();
            if (response.ok) {
              alert('M-Pesa STK Push sent! Please enter your PIN on your phone.');
              router.push(`/track?phone=${phone}`);
            } else {
              throw new Error(result.message || 'STK Push failed');
            }
          } catch (stkErr: any) {
            console.error('Daraja STK push error:', stkErr);
            alert(`Payment trigger error: ${stkErr.message}. Falling back to simulation.`);
            setShowPinModal(true);
          }
        } else {
          // Open Interactive M-Pesa Simulation PIN Modal
          setShowPinModal(true);
        }
      } else {
        alert('Failed to place order. Please try again.');
      }
    } catch (err) {
      console.error('Checkout error:', err);
      alert('An error occurred during checkout.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulatePayment = async () => {
    if (!mpesaPin || mpesaPin.length !== 4) {
      alert('Please enter a 4-digit M-Pesa PIN.');
      return;
    }

    setPaymentSuccess(true);
    
    // Update order status in Supabase if configured
    if (simulatedOrder && isSupabaseConfigured()) {
      try {
        const receipt = 'MPESA' + Math.random().toString(36).substring(2, 9).toUpperCase();
        const res = await fetch('/api/admin/catalog', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'updateOrderPaymentStatus',
            payload: {
              id: simulatedOrder.id,
              status: 'paid',
              mpesaReceipt: receipt
            }
          })
        });
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to update order status.');
        }
      } catch (dbErr) {
        console.error('Error updating order status in Supabase via API:', dbErr);
      }
    }

    setTimeout(() => {
      setShowPinModal(false);
      router.push(`/track?phone=${phone}`);
    }, 2000);
  };

  return (
    <div className="flex-1 bg-white py-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-black text-zinc-950 tracking-tight mb-8">Checkout</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Form Side */}
          <div className="lg:col-span-2 border border-zinc-200 p-8 rounded-3xl bg-white shadow-sm">
            <h2 className="text-xl font-bold text-zinc-900 mb-6">Delivery Details</h2>

            <form onSubmit={handlePlaceOrder} className="flex flex-col gap-5">
              <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-field w-full text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                  M-Pesa Phone Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 0712345678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input-field w-full text-sm"
                />
                <span className="text-xs text-zinc-400 mt-1.5 block">
                  Must be active to receive the STK Push prompt.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                  Delivery Address / Location
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Apartment 4B, Wood Avenue, Kilimani, Nairobi"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="input-field w-full resize-none text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 mt-4 glow-btn text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>🔒</span> Place Order & Pay Ksh {totalAmount.toLocaleString()}
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Order Summary Side */}
          <div className="border border-zinc-200 p-6 rounded-3xl bg-white shadow-sm flex flex-col gap-6">
            <h2 className="text-lg font-bold text-zinc-900 border-b border-zinc-100 pb-4">
              Order Summary
            </h2>

            {/* Product Summary */}
            <div className="flex gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={product.images[0]}
                alt={product.name}
                className="h-16 w-16 object-cover rounded-xl bg-zinc-50 border border-zinc-200"
              />
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold text-zinc-950 truncate">{product.name}</h4>
                <p className="text-xs text-zinc-400 mt-1">Quantity: {quantity}</p>
                <p className="text-xs text-zinc-500 mt-0.5 font-bold">
                  Ksh {product.selling_price.toLocaleString()} each
                </p>
              </div>
            </div>

            {/* Price Calculations */}
            <div className="border-t border-b border-zinc-100 py-4 flex flex-col gap-2">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">Subtotal</span>
                <span className="text-zinc-900 font-bold">Ksh {totalAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">Delivery fee</span>
                <span className="text-emerald-600 font-bold">FREE</span>
              </div>
            </div>

            <div className="flex justify-between items-baseline">
              <span className="text-sm font-bold text-zinc-800">Total</span>
              <span className="text-2xl font-black text-[#ea580c]">
                Ksh {totalAmount.toLocaleString()}
              </span>
            </div>

            {/* Attribution Indicator */}
            {activeRef && (
              <div className="bg-orange-50 border border-orange-100 p-4 rounded-2xl flex items-start gap-2.5">
                <span className="text-lg">🔗</span>
                <div>
                  <h4 className="text-xs font-bold text-orange-800">Attributed Checkout</h4>
                  <p className="text-[11px] text-orange-950 mt-0.5 leading-relaxed">
                    Commission of 10% will be attributed to merchant code:{' '}
                    <strong className="text-[#ea580c] font-black">{activeRef.code}</strong>.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* M-PESA SIMULATION MODAL */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-[2rem] bg-white border border-zinc-200 shadow-2xl p-6 text-center">
            {/* Mpesa Sim Header */}
            <div className="flex items-center justify-center gap-2 mb-6">
              <div className="h-10 w-10 rounded-full bg-[#4ab242] flex items-center justify-center font-extrabold text-white text-lg shadow-lg shadow-[#4ab242]/20">
                M
              </div>
              <span className="text-lg font-black text-zinc-900">M-Pesa STK Push Simulator</span>
            </div>

            {!paymentSuccess ? (
              <>
                <p className="text-sm text-zinc-600 mb-2">
                  Simulating STK Push request sent to{' '}
                  <strong className="text-zinc-900">{phone}</strong>
                </p>
                <p className="text-xs text-zinc-500 mb-6 bg-zinc-50 p-3 rounded-xl border border-zinc-100">
                  Pay <span className="text-zinc-900 font-extrabold">Ksh {totalAmount.toLocaleString()}</span> to{' '}
                  <span className="text-zinc-900 font-extrabold">Dropify Marketplace</span>.
                </p>

                <div className="mb-6">
                  <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">
                    Enter M-Pesa PIN
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={mpesaPin}
                    onChange={(e) => setMpesaPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="input-field text-center text-2xl tracking-widest w-36 mx-auto font-black border-zinc-300"
                  />
                  <span className="text-[10px] text-zinc-400 mt-2 block">
                    Use any 4 digits (e.g. 1234) for simulation testing.
                  </span>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowPinModal(false)}
                    className="flex-1 py-3 outline-btn cursor-pointer text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSimulatePayment}
                    className="flex-1 py-3 rounded-2xl bg-[#4ab242] text-white hover:bg-[#3ea036] transition-all font-bold text-xs shadow-md shadow-[#4ab242]/10 cursor-pointer"
                  >
                    Confirm Pay
                  </button>
                </div>
              </>
            ) : (
              <div className="py-8 flex flex-col items-center gap-4">
                <div className="h-16 w-16 bg-emerald-50 border border-emerald-250 text-emerald-600 rounded-full flex items-center justify-center text-4xl animate-bounce">
                  ✓
                </div>
                <h3 className="text-lg font-bold text-zinc-900">Payment Successful</h3>
                <p className="text-sm text-zinc-500">
                  Transaction processed. Creating M-Pesa receipt...
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center bg-white">
        <p className="text-zinc-500 text-sm font-semibold">Loading checkout session...</p>
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  );
}
