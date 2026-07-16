'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Trash2, ShoppingBag, ArrowLeft, Plus, Minus, ArrowRight } from 'lucide-react';
import { getCart, removeFromCart, updateQuantity, getCartTotal, CartItem } from '@/lib/cart';

export default function CartPage() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    setCartItems(getCart());
    setMounted(true);

    const handleCartUpdate = () => {
      setCartItems(getCart());
    };

    window.addEventListener('cart-updated', handleCartUpdate);
    return () => {
      window.removeEventListener('cart-updated', handleCartUpdate);
    };
  }, []);

  const handleQuantityChange = (productId: string, currentQty: number, delta: number) => {
    const newQty = currentQty + delta;
    if (newQty >= 1) {
      updateQuantity(productId, newQty);
    }
  };

  const handleRemove = (productId: string) => {
    removeFromCart(productId);
  };

  if (!mounted) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white py-20">
        <div className="text-center">
          <div className="h-10 w-10 border-4 border-[#ea580c] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-zinc-500 text-sm font-semibold">Loading cart...</p>
        </div>
      </div>
    );
  }

  const subtotal = getCartTotal();
  const deliveryFee = cartItems.length > 0 ? 130 : 0;
  const total = subtotal + deliveryFee;

  return (
    <div className="flex-1 bg-white py-12">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-black text-zinc-950 tracking-tight mb-8">Shopping Cart</h1>

        {cartItems.length === 0 ? (
          <div className="border border-zinc-200 p-16 text-center rounded-[2rem] bg-white shadow-sm flex flex-col items-center justify-center gap-5">
            <div className="h-16 w-16 bg-orange-50 border border-orange-100 rounded-full flex items-center justify-center text-[#ea580c]">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900 mb-1">Your cart is empty</h2>
              <p className="text-sm text-zinc-500">
                You haven&apos;t added any products to your storefront shopping cart yet.
              </p>
            </div>
            <Link href="/" className="glow-btn px-8 py-3.5 text-sm flex items-center gap-2">
              Browse Marketplace <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Cart Items List */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              {cartItems.map((item) => (
                <div
                  key={item.productId}
                  className="border border-zinc-200 p-5 rounded-3xl bg-white shadow-sm flex items-start gap-4"
                >
                  {/* Image */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-20 w-20 object-cover rounded-2xl bg-zinc-50 border border-zinc-200 shrink-0"
                  />

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-extrabold text-zinc-900 truncate leading-snug max-w-[200px]">
                        {item.name}
                      </h3>
                      {item.deliveryTime === '10-25 working days' && (
                        <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[8px] font-black px-1.5 py-0.5 rounded leading-none uppercase">
                          Overseas
                        </span>
                      )}
                    </div>
                    {item.deliveryTime && (
                      <p className="text-[10px] text-zinc-400 font-semibold mt-0.5">
                        Delivery: {item.deliveryTime}
                      </p>
                    )}
                    <p className="text-xs text-[#ea580c] font-bold mt-1">
                      Ksh {item.price.toLocaleString()} each
                    </p>

                    <div className="flex items-center justify-between mt-4">
                      {/* Quantity Selector */}
                      <div className="flex items-center bg-zinc-100 border border-zinc-200 rounded-lg p-0.5">
                        <button
                          onClick={() => handleQuantityChange(item.productId, item.quantity, -1)}
                          className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-white transition-all font-bold cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center text-zinc-900 font-extrabold text-xs">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => handleQuantityChange(item.productId, item.quantity, 1)}
                          className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-white transition-all font-bold cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={() => handleRemove(item.productId)}
                        className="text-zinc-400 hover:text-red-500 transition-colors flex items-center gap-1 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <div className="mt-4">
                <Link
                  href="/"
                  className="text-xs text-[#ea580c] hover:underline font-bold flex items-center gap-1"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Continue Shopping
                </Link>
              </div>
            </div>

            {/* Cart Summary */}
            <div className="border border-zinc-200 p-6 rounded-3xl bg-white shadow-sm flex flex-col gap-6">
              <h2 className="text-lg font-bold text-zinc-900 border-b border-zinc-100 pb-4">
                Summary
              </h2>

              <div className="flex flex-col gap-3">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">Subtotal</span>
                  <span className="text-zinc-900 font-bold">Ksh {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">Delivery Fee (Nakuru)</span>
                  <span className="text-zinc-900 font-bold">Ksh {deliveryFee.toLocaleString()}</span>
                </div>
                <div className="border-t border-zinc-100 pt-4 flex justify-between items-baseline">
                  <span className="text-sm font-bold text-zinc-800">Total</span>
                  <span className="text-2xl font-black text-[#ea580c]">
                    Ksh {total.toLocaleString()}
                  </span>
                </div>
              </div>

              <button
                onClick={() => router.push('/checkout')}
                className="w-full py-4 glow-btn text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                Proceed to Checkout <ArrowRight className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
