"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  Package,
  Truck,
  CheckCircle,
  Clock,
  Store,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from "lucide-react";
import { formatNaira } from "@/lib/currency";
import { supabase } from "@/lib/supabaseBrowser";

interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  selectedSize: string;
  selectedColor?: string;
  price: number;
  quantity: number;
}

interface CustomerOrder {
  orderNumber: string;
  status: "confirmed" | "shipped" | "delivered" | "cancelled";
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  createdAt: string;
  deliveryType: "DELIVERY" | "PICKUP";
  deliveryCity: string;
}

function StatusBadge({
  status,
  deliveryType,
}: {
  status: CustomerOrder["status"];
  deliveryType?: CustomerOrder["deliveryType"];
}) {
  const isPickup = deliveryType === "PICKUP";

  if (isPickup && status === "shipped") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase border bg-emerald-100/80 text-emerald-900 border-emerald-300">
        <Store className="w-3 h-3 text-emerald-800" />
        Ready for Pickup
      </span>
    );
  }

  if (isPickup && status === "delivered") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase border bg-[#2A4D33]/15 text-[#2A4D33] border-[#2A4D33]/30">
        <CheckCircle className="w-3 h-3" />
        Picked Up
      </span>
    );
  }

  const map: Record<string, { label: string; color: string; Icon: React.ElementType }> = {
    confirmed: { label: "Order Confirmed", color: "bg-amber-50 text-amber-800 border-amber-200", Icon: Clock },
    shipped: { label: "On Its Way", color: "bg-blue-50 text-blue-800 border-blue-200", Icon: Truck },
    delivered: { label: "Delivered", color: "bg-[#2A4D33]/10 text-[#2A4D33] border-[#2A4D33]/30", Icon: CheckCircle },
    cancelled: { label: "Cancelled", color: "bg-red-50 text-red-700 border-red-200", Icon: Package },
  };
  const { label, color, Icon } = map[status] || map.confirmed;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase border ${color}`}>
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}

function OrderCard({ order }: { order: CustomerOrder }) {
  const [expanded, setExpanded] = useState(false);
  const date = new Date(order.createdAt).toLocaleDateString("en-NG", {
    day: "numeric", month: "long", year: "numeric",
  });

  return (
    <div className="bg-white border border-[#2C2621]/15 rounded-2xl overflow-hidden shadow-sm">
      {/* Header Row */}
      <button
        onClick={() => setExpanded((p) => !p)}
        className="w-full text-left px-5 py-4 flex items-center justify-between gap-3 hover:bg-[#FAF7F2] transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 min-w-0">
          <div>
            <span className="text-[9px] tracking-widest uppercase text-[#8C7A6B] block">Order</span>
            <span className="font-serif text-sm font-bold text-[#1E1B18] tracking-wider">#{order.orderNumber}</span>
          </div>
          <div className="hidden sm:block w-px h-8 bg-[#2C2621]/15" />
          <div>
            <span className="text-[9px] tracking-widest uppercase text-[#8C7A6B] block">Placed</span>
            <span className="text-xs text-[#1E1B18] font-medium">{date}</span>
          </div>
          <div className="hidden sm:block w-px h-8 bg-[#2C2621]/15" />
          <div>
            <span className="text-[9px] tracking-widest uppercase text-[#8C7A6B] block">Total</span>
            <span className="font-serif text-sm font-bold text-[#1E1B18]">{formatNaira(order.total)}</span>
          </div>
          <div className="hidden sm:block w-px h-8 bg-[#2C2621]/15" />
          <div>
            <span className="text-[9px] tracking-widest uppercase text-[#8C7A6B] block">Fulfillment</span>
            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${order.deliveryType === "PICKUP" ? "text-[#2A4D33]" : "text-[#8C6D46]"}`}>
              {order.deliveryType === "PICKUP" ? <Store className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
              {order.deliveryType === "PICKUP" ? "Atelier Pickup" : `Delivery · ${order.deliveryCity}`}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <StatusBadge status={order.status} deliveryType={order.deliveryType} />
          {expanded ? <ChevronUp className="w-4 h-4 text-[#8C7A6B]" /> : <ChevronDown className="w-4 h-4 text-[#8C7A6B]" />}
        </div>
      </button>

      {/* Expandable details */}
      {expanded && (
        <div className="border-t border-[#2C2621]/10 px-5 py-4 space-y-4 bg-[#FAF7F2]">
          {/* Status timeline */}
          <div className="flex items-center gap-0">
            {(["confirmed", "shipped", "delivered"] as const).map((s, i) => {
              const reached =
                s === "confirmed" ? true :
                s === "shipped" ? ["shipped", "delivered"].includes(order.status) :
                order.status === "delivered";
              const labels: Record<string, string> = {
                confirmed: "Confirmed",
                shipped: order.deliveryType === "PICKUP" ? "Ready" : "Shipped",
                delivered: order.deliveryType === "PICKUP" ? "Collected" : "Delivered",
              };
              return (
                <React.Fragment key={s}>
                  <div className="flex flex-col items-center gap-1">
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${reached ? "bg-[#2A4D33] border-[#2A4D33]" : "bg-white border-[#2C2621]/25"}`}>
                      {reached && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <span className={`text-[9px] uppercase tracking-wider font-semibold ${reached ? "text-[#2A4D33]" : "text-[#8C7A6B]"}`}>{labels[s]}</span>
                  </div>
                  {i < 2 && (
                    <div className={`flex-1 h-0.5 mb-5 mx-1 transition-all ${["shipped", "delivered"].includes(order.status) && i === 0 ? "bg-[#2A4D33]" : order.status === "delivered" && i === 1 ? "bg-[#2A4D33]" : "bg-[#2C2621]/15"}`} />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Items */}
          <div className="space-y-3">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 bg-white rounded-xl p-3 border border-[#2C2621]/10">
                <div className="relative w-14 h-16 rounded-lg overflow-hidden bg-[#EDE5DC] shrink-0 border border-[#2C2621]/10">
                  {item.productImage ? (
                    <Image src={item.productImage} alt={item.productName} fill sizes="56px" className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-5 h-5 text-[#8C7A6B]" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-serif text-xs uppercase font-semibold text-[#1E1B18] leading-tight truncate">{item.productName}</h4>
                  <p className="text-[10px] text-[#8C7A6B] mt-0.5 uppercase tracking-wider">
                    Size: {item.selectedSize}
                    {item.selectedColor && ` · ${item.selectedColor}`}
                    {" · "} Qty: {item.quantity}
                  </p>
                </div>
                <span className="font-serif text-sm font-semibold text-[#1E1B18] shrink-0">
                  {formatNaira(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Price breakdown */}
          <div className="bg-white rounded-xl p-3.5 border border-[#2C2621]/10 space-y-1.5 text-xs text-[#5C4D3C]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-serif font-medium text-[#1E1B18]">{formatNaira(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[#2A4D33]">
                <span>VIP Discount</span>
                <span>-{formatNaira(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{order.deliveryType === "PICKUP" ? "Pickup" : "Delivery"}</span>
              <span className="italic text-[#8C7A6B]">{order.shipping === 0 ? "Complimentary" : formatNaira(order.shipping)}</span>
            </div>
            {order.total > (order.subtotal - order.discount + order.shipping) && (
              <div className="flex justify-between">
                <span>Taxes &amp; Processing Fee</span>
                <span className="font-serif font-medium text-[#1E1B18]">
                  {formatNaira(order.total - (order.subtotal - order.discount + order.shipping))}
                </span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-[#1E1B18] pt-1.5 border-t border-[#2C2621]/10">
              <span className="font-serif uppercase tracking-wider text-sm">Total Paid</span>
              <span className="font-serif text-base">{formatNaira(order.total)}</span>
            </div>
          </div>

          {/* Pickup notice */}
          {order.deliveryType === "PICKUP" && (
            <div className={`rounded-xl p-3.5 border text-xs ${
              order.status === "shipped"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : order.status === "delivered"
                ? "bg-[#2A4D33]/10 border-[#2A4D33]/20 text-[#2A4D33]"
                : "bg-[#EDE5DC] border-[#8C6D46]/20 text-[#5C4D3C]"
            }`}>
              <div className="flex items-start gap-2.5">
                <Store className={`w-4 h-4 shrink-0 mt-0.5 ${
                  order.status === "shipped" ? "text-emerald-700" : "text-[#8C6D46]"
                }`} />
                <div>
                  <p className="font-semibold text-[#1E1B18] mb-0.5">
                    {order.status === "delivered"
                      ? "Order Picked Up"
                      : order.status === "shipped"
                      ? "Package is Ready for Pickup!"
                      : "In-Store Pickup at Rii Amor Atelier"}
                  </p>
                  <p>No 1 Emem Close, off Elejiji Avenue, Obio-Akpor, Port Harcourt.</p>
                  {order.status === "shipped" && (
                    <p className="mt-1 font-semibold text-emerald-800">
                      Your package is packed and ready! Please present order #{order.orderNumber} at the atelier to collect it.
                    </p>
                  )}
                  {order.status === "confirmed" && (
                    <p className="mt-1 text-[#8C7A6B]">
                      We are preparing your piece. Status will update here automatically and you will receive an email once it is packed.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const executeLookup = useCallback(async (phoneNumber: string, silent = false) => {
    const digits = phoneNumber.replace(/\D/g, "");
    if (digits.length < 7) {
      if (!silent) setError("Please enter a valid Nigerian phone number.");
      return;
    }
    if (!silent) {
      setError("");
      setLoading(true);
    }
    try {
      const res = await fetch(`/api/orders/lookup?phone=${encodeURIComponent(digits)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        if (!silent) {
          setError(data?.error || "Could not look up orders. Please try again.");
          setOrders(null);
        }
      } else {
        setOrders(data);
        setSearched(true);
      }
    } catch {
      if (!silent) {
        setError("Network error. Please check your connection and try again.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Auto-search on page load if phone query is present
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const p = params.get("phone") || params.get("number");
    if (p) {
      setPhone(p);
      executeLookup(p);
    }
  }, [executeLookup]);

  // Supabase Realtime channel + fallback polling so status changes (e.g. Ready for Pickup) update instantly
  useEffect(() => {
    if (!searched || !phone) return;

    const channel = supabase
      .channel(`realtime-orders-${phone}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          executeLookup(phone, true);
        }
      )
      .subscribe();

    const interval = setInterval(() => {
      executeLookup(phone, true);
    }, 10000);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [searched, phone, executeLookup]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearched(false);
    executeLookup(phone);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      {/* Header */}
      <div className="bg-[#1E1B18] text-[#EAE2D7] text-[9px] sm:text-[11px] tracking-[0.2em] uppercase py-1.5 sm:py-2 px-3 text-center font-medium">
        FREE NATIONWIDE DELIVERY ON ORDERS OVER ₦250,000
      </div>
      <div className="bg-[#F4EFEA]/95 backdrop-blur-md border-b border-[#2C2621]/15 px-4 sm:px-8 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 text-xs tracking-widest uppercase text-[#5C4D3C] hover:text-[#8C6D46] transition-colors font-medium">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Shop</span>
        </Link>
        <div className="relative w-12 h-12">
          <Image src="/images/logo-transparent.png" alt="Rii Amor" fill sizes="48px" className="object-contain" />
        </div>
        <div className="w-24" /> {/* spacer */}
      </div>

      {/* Page Content */}
      <div className="max-w-2xl mx-auto px-4 py-10 sm:py-16">
        {/* Title */}
        <div className="text-center mb-10">
          <span className="text-[9px] tracking-[0.4em] uppercase text-[#8C7A6B] block mb-2">Rii Amor Atelier</span>
          <h1 className="font-serif text-3xl sm:text-4xl uppercase tracking-[0.1em] font-bold text-[#1E1B18]">My Orders</h1>
          <p className="text-xs text-[#736555] mt-3 tracking-wide max-w-sm mx-auto leading-relaxed">
            Enter the phone number you used at checkout to view your order history and track deliveries live.
          </p>
        </div>

        {/* Search Form */}
        <form onSubmit={handleLookup} className="bg-white border border-[#2C2621]/15 rounded-2xl p-6 shadow-sm mb-8">
          <label className="text-[10px] tracking-[0.25em] uppercase font-semibold text-[#8C7A6B] block mb-2">
            Phone Number Used at Checkout
          </label>
          <div className="flex gap-3">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 08101234567"
              className="flex-1 bg-[#FAF7F2] border border-[#2C2621]/20 rounded-xl px-4 py-3 text-sm font-medium text-[#1E1B18] placeholder:text-[#8C7A6B] focus:outline-none focus:border-[#1E1B18] tracking-wider"
              maxLength={14}
            />
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-3 bg-[#1E1B18] hover:bg-[#8C6D46] text-[#FAF7F2] rounded-xl text-xs tracking-[0.2em] uppercase font-semibold transition-colors flex items-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <span className="animate-pulse">Searching…</span>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Find Orders</span>
                </>
              )}
            </button>
          </div>
          {error && (
            <p className="text-xs text-[#992222] mt-2.5 tracking-wide">{error}</p>
          )}
        </form>

        {/* Results */}
        {searched && orders !== null && (
          <div>
            {orders.length === 0 ? (
              <div className="text-center py-12 text-[#8C7A6B]">
                <Package className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p className="font-serif text-lg uppercase tracking-wider text-[#1E1B18]">No Orders Found</p>
                <p className="text-xs mt-1 tracking-wide">
                  We couldn&apos;t find any orders for that phone number. Try the number you entered at checkout.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-1 border-b border-[#2C2621]/10">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="text-[10px] tracking-widest uppercase text-[#8C7A6B] font-semibold">
                      Live Tracking · {orders.length} order{orders.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <button
                    onClick={() => executeLookup(phone)}
                    disabled={loading}
                    className="flex items-center gap-1.5 text-[10px] tracking-wider uppercase font-semibold text-[#8C6D46] hover:text-[#1E1B18] transition-colors py-1 px-2 rounded-lg hover:bg-black/5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
                    <span>Refresh</span>
                  </button>
                </div>
                {orders.map((order) => (
                  <OrderCard key={order.orderNumber} order={order} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Help note */}
        {!searched && (
          <div className="text-center text-[10px] text-[#8C7A6B] tracking-wide">
            <p>Can&apos;t find your order? Contact us on Instagram{" "}
              <span className="text-[#8C6D46] font-semibold">@rii.amor</span> or WhatsApp with your order number.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
