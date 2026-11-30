"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { X, Trash2, Plus, Minus, ShieldCheck, Sparkles, Package } from "lucide-react";
import { CartItem } from "@/data/products";
import { formatNaira } from "@/lib/currency";
import CheckoutModal from "@/components/CheckoutModal";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (productId: string, size: string, delta: number, color?: string) => void;
  onRemoveItem: (productId: string, size: string, color?: string) => void;
  onClearCart?: () => void;
  onOrderSuccess?: () => void;
}

export default function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOrderSuccess,
}: CartDrawerProps) {
  const [promoCode, setPromoCode] = useState("");
  const [discountApplied, setDiscountApplied] = useState(false);
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [appliedPromoLabel, setAppliedPromoLabel] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoError, setPromoError] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState("");

  // Automatically reset orderComplete if customer adds new items to their cart
  React.useEffect(() => {
    if (cart.length > 0 && orderComplete) {
      setOrderComplete(false);
    }
  }, [cart.length, orderComplete]);

  if (!isOpen) return null;

  const getItemPrice = (item: CartItem) => {
    if (item.selectedColor && item.product.colorVariants) {
      const cv = item.product.colorVariants.find(
        (c) => c.name.toLowerCase() === item.selectedColor?.toLowerCase()
      );
      if (cv && cv.price !== undefined && cv.price > 0) {
        return cv.price;
      }
    }
    return item.product.price;
  };

  const getItemMaxStock = (item: CartItem) => {
    if (item.selectedColor && item.product.colorVariants) {
      const cv = item.product.colorVariants.find(
        (c) => c.name.toLowerCase() === item.selectedColor?.toLowerCase()
      );
      if (cv && cv.quantity !== undefined) {
        return cv.quantity;
      }
    }
    return item.product.quantity;
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + getItemPrice(item) * item.quantity,
    0
  );

  const effectiveDiscount = discountApplied ? Math.min(subtotal, discountAmount) : 0;
  // Shipping shown in cart is indicative only — actual fee comes from Pickdropr live quote at checkout
  const total = Math.max(0, subtotal - effectiveDiscount);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promoCode.trim().toUpperCase();
    if (!trimmed) return;

    setPromoLoading(true);
    setPromoError("");
    try {
      const res = await fetch("/api/promo-codes/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed, subtotal }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setDiscountApplied(true);
        setAppliedPromoCode(data.code);
        setAppliedPromoLabel(data.label);
        setDiscountAmount(data.discountAmount);
        setPromoError("");
      } else {
        setDiscountApplied(false);
        setAppliedPromoCode("");
        setAppliedPromoLabel("");
        setDiscountAmount(0);
        setPromoError(data.error || "Invalid promo code.");
      }
    } catch {
      setPromoError("Could not verify promo code. Please try again.");
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = () => {
    setPromoCode("");
    setDiscountApplied(false);
    setAppliedPromoCode("");
    setAppliedPromoLabel("");
    setDiscountAmount(0);
    setPromoError("");
  };

  const handleOpenCheckout = () => {
    setCheckoutOpen(true);
  };

  const handleOrderComplete = (orderNum: string) => {
    setConfirmedOrderNumber(orderNum);
    setOrderComplete(true);
    setCheckoutOpen(false);
    onClearCart?.();
    onOrderSuccess?.();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#FAF7F2] border-l border-[#2C2621]/20 shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="px-6 py-5 border-b border-[#2C2621]/15 bg-[#F4EFEA] flex items-center justify-between">
            <div>
              <span className="text-[9px] tracking-[0.3em] uppercase text-[#8C7A6B] block">
                YOUR SELECTION
              </span>
              <h2 className="font-serif text-lg tracking-[0.15em] uppercase font-semibold text-[#1E1B18]">
                SHOPPING BAG ({cart.reduce((n, i) => n + i.quantity, 0)})
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {/* Track Previous Orders */}
              <Link
                href="/orders"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#2C2621]/20 bg-white hover:bg-[#1E1B18] hover:text-[#FAF7F2] text-[#1E1B18] text-[10px] tracking-[0.18em] uppercase font-semibold transition-all group"
                title="View & track your previous orders"
              >
                <Package className="w-3.5 h-3.5 group-hover:text-[#C9A87C] transition-colors" />
                <span>Track Orders</span>
              </Link>
              <button
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-[#EDE5DC] text-[#1E1B18] transition-colors"
                aria-label="Close cart"
              >
                <X className="w-5 h-5 stroke-[1.5]" />
              </button>
            </div>
          </div>

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {orderComplete ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12">
                <div className="w-14 h-14 rounded-full bg-[#2A4D33]/10 text-[#2A4D33] flex items-center justify-center mb-4">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h3 className="font-serif text-xl tracking-wide uppercase font-semibold text-[#1E1B18]">
                  GRAZIE! ORDER CONFIRMED
                </h3>
                <p className="text-xs text-[#736555] tracking-wide mt-2 max-w-xs leading-relaxed">
                  Your acquisition is being prepared with archival tissue and Florence atelier seals.
                </p>
                {confirmedOrderNumber && (
                  <div className="mt-3 px-3 py-1.5 rounded-full bg-[#EDE5DC] border border-[#2C2621]/15 text-xs font-semibold text-[#1E1B18] tracking-widest uppercase">
                    Order #{confirmedOrderNumber}
                  </div>
                )}
                <button
                  onClick={() => {
                    setOrderComplete(false);
                    onClose();
                  }}
                  className="mt-6 px-6 py-2.5 bg-[#1E1B18] text-[#FAF7F2] rounded-full text-xs tracking-[0.2em] uppercase font-medium hover:bg-[#8C6D46] transition-colors"
                >
                  CONTINUE EXPLORING
                </button>
              </div>
            ) : cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 text-[#8C7A6B]">
                <p className="font-serif text-lg uppercase tracking-wider text-[#1E1B18]">
                  YOUR BAG IS EMPTY
                </p>
                <p className="text-xs tracking-wider mt-1">
                  Explore our curated Italian animalier edit.
                </p>
                <button
                  onClick={onClose}
                  className="mt-5 px-6 py-2 border border-[#2C2621]/30 rounded-full text-xs tracking-[0.2em] uppercase font-medium text-[#1E1B18] hover:bg-[#1E1B18] hover:text-[#FAF7F2] transition-colors"
                >
                  DISCOVER COLLECTION
                </button>
                {/* Returning customer shortcut */}
                <div className="mt-6 pt-6 border-t border-[#2C2621]/10 w-full">
                  <p className="text-[10px] tracking-widest uppercase text-[#8C7A6B] mb-3">Already ordered with us?</p>
                  <Link
                    href="/orders"
                    onClick={onClose}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#EDE5DC] hover:bg-[#1E1B18] hover:text-[#FAF7F2] text-[#1E1B18] rounded-full text-xs tracking-[0.2em] uppercase font-semibold transition-all group border border-[#2C2621]/15"
                  >
                    <Package className="w-3.5 h-3.5 group-hover:text-[#C9A87C] transition-colors" />
                    TRACK MY PREVIOUS ORDERS
                  </Link>
                </div>
              </div>
            ) : (
              cart.map((item) => {
                // Determine item display image (color-variant-specific if available)
                const cv = item.selectedColor
                  ? item.product.colorVariants?.find((c) => c.name === item.selectedColor)
                  : null;
                const displayImage =
                  cv && cv.images && cv.images.length > 0
                    ? cv.images[0]
                    : item.product.image;

                const itemKey = `${item.product.id}-${item.selectedSize}-${item.selectedColor || "default"}`;

                return (
                  <div
                    key={itemKey}
                    className="flex gap-4 p-3 bg-white rounded-xl border border-[#2C2621]/10 shadow-xs"
                  >
                    <div className="relative w-20 h-24 rounded-lg overflow-hidden bg-[#EDE5DC] shrink-0 border border-[#2C2621]/10">
                      <Image
                        src={displayImage}
                        alt={item.product.name}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>

                    <div className="flex flex-col justify-between flex-1">
                      <div>
                        <div className="flex justify-between items-start">
                          <h4 className="font-serif text-sm uppercase font-semibold text-[#1E1B18] leading-tight">
                            {item.product.name}
                          </h4>
                          <button
                            onClick={() =>
                              onRemoveItem(item.product.id, item.selectedSize, item.selectedColor)
                            }
                            className="text-[#8C7A6B] hover:text-[#992222] p-1 transition-colors"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-[10px] tracking-wider uppercase text-[#8C7A6B] mt-1 flex items-center gap-1.5 flex-wrap">
                          <span>
                            Size: <span className="font-semibold text-[#1E1B18]">{item.selectedSize}</span>
                          </span>
                          {item.selectedColor && (
                            <>
                              <span>•</span>
                              <span>
                                Color: <span className="font-semibold text-[#8C6D46]">{item.selectedColor}</span>
                              </span>
                            </>
                          )}
                        </div>

                        <div className="font-serif text-sm font-medium text-[#1E1B18] mt-1">
                          {formatNaira(getItemPrice(item))}
                        </div>
                      </div>

                      {/* Quantity controls */}
                      <div className="flex items-center justify-between pt-2 border-t border-[#2C2621]/5">
                        <div className="flex items-center border border-[#2C2621]/20 rounded-full bg-[#FAF7F2]">
                          <button
                            onClick={() =>
                              onUpdateQuantity(
                                item.product.id,
                                item.selectedSize,
                                -1,
                                item.selectedColor
                              )
                            }
                            className="p-1 hover:text-[#8C6D46] transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-medium font-sans">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              onUpdateQuantity(
                                item.product.id,
                                item.selectedSize,
                                1,
                                item.selectedColor
                              )
                            }
                            disabled={(() => {
                              const max = getItemMaxStock(item);
                              return max !== undefined && item.quantity >= max;
                            })()}
                            className="p-1 hover:text-[#8C6D46] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            title={(() => {
                              const max = getItemMaxStock(item);
                              return max !== undefined && item.quantity >= max
                                ? `Max stock reached (${max} available)`
                                : "Increase quantity";
                            })()}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="text-xs font-serif font-semibold text-[#1E1B18]">
                          {formatNaira(getItemPrice(item) * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer & Checkout */}
          {cart.length > 0 && !orderComplete && (
            <div className="px-6 py-5 border-t border-[#2C2621]/15 bg-[#F4EFEA] space-y-3">
              {/* Promo code form */}
              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <input
                  type="text"
                  placeholder="PROMO CODE"
                  value={promoCode}
                  onChange={(e) => {
                    setPromoCode(e.target.value);
                    if (promoError) setPromoError("");
                  }}
                  disabled={discountApplied}
                  className="flex-1 bg-white border border-[#2C2621]/20 rounded-lg px-3 py-1.5 text-xs tracking-wider uppercase placeholder:text-[#8C7A6B] focus:outline-none focus:border-[#1E1B18] disabled:bg-[#EDE5DC]/40"
                />
                {discountApplied ? (
                  <button
                    type="button"
                    onClick={handleRemovePromo}
                    className="px-3 py-1.5 bg-[#992222]/10 hover:bg-[#992222] text-[#992222] hover:text-white rounded-lg text-[10px] tracking-wider uppercase font-medium border border-[#992222]/20 transition-all"
                  >
                    REMOVE
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={promoLoading || !promoCode.trim()}
                    className="px-3 py-1.5 bg-[#EDE5DC] hover:bg-[#1E1B18] disabled:opacity-50 text-[#1E1B18] hover:text-[#FAF7F2] rounded-lg text-[10px] tracking-wider uppercase font-medium border border-[#2C2621]/20 transition-all"
                  >
                    {promoLoading ? "..." : "APPLY"}
                  </button>
                )}
              </form>

              {promoError && (
                <p className="text-[10px] text-[#992222] tracking-wide uppercase font-medium">
                  {promoError}
                </p>
              )}

              {discountApplied && (
                <div className="text-[11px] text-[#2A4D33] tracking-wide flex items-center justify-between font-medium">
                  <span>
                    PROMO {appliedPromoCode} ({appliedPromoLabel})
                  </span>
                  <span>-{formatNaira(effectiveDiscount)}</span>
                </div>
              )}

              {/* Subtotal breakdown */}
              <div className="space-y-1.5 text-xs text-[#5C4D3C] pt-2 border-t border-[#2C2621]/10">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-serif text-sm font-medium text-[#1E1B18]">
                    {formatNaira(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Fulfillment</span>
                  <span className="font-serif text-xs font-medium text-[#8C7A6B] italic">
                    Pickup or Delivery chosen at checkout
                  </span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-[#1E1B18] pt-2 border-t border-[#2C2621]/15">
                  <span className="font-serif tracking-wider uppercase">Subtotal</span>
                  <span className="font-serif text-lg">{formatNaira(total)}</span>
                </div>
              </div>

              {/* Checkout Button */}
              <button
                onClick={handleOpenCheckout}
                className="w-full py-3 bg-[#1E1B18] hover:bg-[#2C2621] text-[#FAF7F2] rounded-full text-xs tracking-[0.25em] uppercase font-medium transition-all shadow-md flex items-center justify-center gap-2 mt-2"
              >
                PROCEED TO SECURE CHECKOUT
              </button>

              <div className="flex items-center justify-center gap-2 text-[10px] text-[#8C7A6B] tracking-wider uppercase pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2A4D33]" />
                <span>Powered by Paystack · 256-bit encrypted</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Checkout Modal — Paystack + Pickdropr */}
      <CheckoutModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        cart={cart}
        subtotal={subtotal}
        discount={effectiveDiscount}
        discountApplied={discountApplied}
        promoCode={appliedPromoCode || promoCode}
        onOrderComplete={handleOrderComplete}
      />
    </div>
  );
}
