"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  X,
  MapPin,
  User,
  Phone,
  Mail,
  CheckCircle,
  Truck,
  Store,
  ShieldCheck,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { CartItem } from "@/data/products";
import { formatNaira, calculateProcessingFee } from "@/lib/currency";

// Paystack types for both V1 and V2
declare global {
  interface Window {
    PaystackPop?: {
      setup?: (config: Record<string, unknown>) => { openIframe: () => void };
      new (): {
        newTransaction: (config: Record<string, unknown>) => void;
      };
    };
  }
}

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  subtotal: number;
  discount: number;
  discountApplied: boolean;
  promoCode: string;
  onOrderComplete: (orderNumber: string) => void;
}

type Step = "details" | "shipping" | "payment" | "success";

interface ShippingQuote {
  quote_id: string;
  price: number;
  currency: string;
  distance_km?: number | null;
  eta_minutes?: number | null;
  eta_description?: string;
  carrier?: string;
  isInterstate?: boolean;
}

const PAYSTACK_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ||
  process.env.PAYSTACK_PUBLIC_KEY ||
  "";
const PAYSTACK_SPLIT_CODE =
  process.env.NEXT_PUBLIC_PAYSTACK_SPLIT_CODE ||
  process.env.PAYSTACK_SPLIT_CODE ||
  "";

// Rii Amor Dispatch Atelier (Port Harcourt, Rivers State)
const RII_AMOR_PICKUP = {
  address:
    "No 1 Emem Close, off Elejiji Avenue, Obio-Akpor, Port Harcourt, Rivers State",
  city: "Port Harcourt",
  lat: 4.845,
  lng: 7.075,
};

export default function CheckoutModal({
  isOpen,
  onClose,
  cart,
  subtotal,
  discount,
  discountApplied,
  promoCode,
  onOrderComplete,
}: CheckoutModalProps) {
  const [step, setStep] = useState<Step>("details");

  // Delivery method: "delivery" (courier/rider) or "pickup" (in-store atelier pickup)
  const [deliveryMethod, setDeliveryMethod] = useState<"delivery" | "pickup">(
    "delivery",
  );

  // Customer details
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Shipping
  const [city, setCity] = useState("Port Harcourt");
  const [address, setAddress] = useState("");
  const [shippingQuote, setShippingQuote] = useState<ShippingQuote | null>(
    null,
  );
  const [quotingShipping, setQuotingShipping] = useState(false);
  const [shippingError, setShippingError] = useState("");
  const [, setUseFixedShipping] = useState(false);

  // Order
  const [orderNumber, setOrderNumber] = useState("");
  const [, setPaymentRef] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState("");

  // Shipping cost:
  // If pickup: ₦0 (Free atelier pickup)
  // If delivery: orders ≥ ₦250k are free, otherwise use live quote
  const shippingCost =
    deliveryMethod === "pickup"
      ? 0
      : subtotal >= 250000
        ? 0
        : (shippingQuote?.price ?? null);

  const baseAmount = Math.max(0, subtotal - discount + (shippingCost ?? 0));
  const { fee: processingFee, total } = calculateProcessingFee(baseAmount);

  // Load Paystack script
  useEffect(() => {
    if (!isOpen) return;
    if (document.getElementById("paystack-script")) return;
    const script = document.createElement("script");
    script.id = "paystack-script";
    script.src = "https://js.paystack.co/v1/inline.js";
    script.async = true;
    document.head.appendChild(script);
  }, [isOpen]);

  const reset = () => {
    setStep("details");
    setName("");
    setEmail("");
    setPhone("");
    setCity("Port Harcourt");
    setAddress("");
    setShippingQuote(null);
    setShippingError("");
    setUseFixedShipping(false);
    setOrderNumber("");
    setPaymentRef("");
    setIsProcessing(false);
    setProcessingMessage("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  // ── Step 1: Customer details ──────────────────────────────────────────
  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStep("shipping");
  };

  // ── Step 2: Get shipping quote ────────────────────────────────────────
  const fetchQuote = async (targetAddress: string, targetCity: string) => {
    if (!targetAddress.trim()) {
      setShippingQuote(null);
      return;
    }
    setShippingError("");
    setQuotingShipping(true);

    try {
      const res = await fetch("/api/shipping/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city: targetCity,
          pickup: RII_AMOR_PICKUP,
          dropoff: { address: targetAddress },
        }),
      });

      const data = await res.json();

      if (res.ok && data.price) {
        setShippingQuote(data);
        setUseFixedShipping(false);
        setShippingError("");
      } else {
        console.warn("Quote unavailable:", data?.error);
        setShippingError(
          "Could not get a live delivery quote. Please check your address and try again.",
        );
      }
    } catch {
      setShippingError(
        "Network error fetching delivery quote. Please try again.",
      );
    } finally {
      setQuotingShipping(false);
    }
  };

  // Debounced auto-quote when address or city changes (must run unconditionally above any early return)
  useEffect(() => {
    if (!isOpen || step !== "shipping") return;
    if (!address.trim() || address.trim().length < 4) {
      setShippingQuote(null);
      return;
    }

    const timer = setTimeout(() => {
      fetchQuote(address, city);
    }, 600); // 600ms debounce when user pauses typing

    return () => clearTimeout(timer);
  }, [address, city, step, isOpen]);

  if (!isOpen) return null;

  const handleGetQuote = async () => {
    await fetchQuote(address, city);
  };

  const handleShippingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // If customer selected in-store atelier pickup, proceed immediately with ₦0 fee
    if (deliveryMethod === "pickup") {
      setStep("payment");
      return;
    }

    // For free shipping orders, skip quote requirement
    if (subtotal >= 250000) {
      setStep("payment");
      return;
    }

    // Must have a live quote before proceeding
    if (!shippingQuote) {
      await handleGetQuote();
      return;
    }

    setStep("payment");
  };

  // ── Step 3: Paystack payment ──────────────────────────────────────────
  const generateRef = () =>
    `RA-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

  const handlePayWithPaystack = () => {
    if (!window.PaystackPop) {
      alert("Payment system is loading, please try again in a moment.");
      return;
    }

    const ref = generateRef();
    setPaymentRef(ref);

    const onPaymentDone = (resObj?: {
      reference?: string;
      trxref?: string;
    }) => {
      const confirmedRef = resObj?.reference || resObj?.trxref || ref;
      handlePaymentSuccess(confirmedRef);
    };

    const config: Record<string, unknown> = {
      key: PAYSTACK_PUBLIC_KEY,
      email,
      amount: Math.round(total * 100), // in kobo
      currency: "NGN",
      ref,
      ...(PAYSTACK_SPLIT_CODE
        ? {
            split_code: PAYSTACK_SPLIT_CODE,
          }
        : {}),
      metadata: {
        custom_fields: [
          {
            display_name: "Customer Name",
            variable_name: "customer_name",
            value: name,
          },
          { display_name: "Phone", variable_name: "phone", value: phone },
          {
            display_name: "Delivery Address",
            variable_name: "address",
            value: address,
          },
          { display_name: "City", variable_name: "city", value: city },
        ],
      },
      callback: (response: { reference?: string; trxref?: string }) => {
        onPaymentDone(response);
      },
      onSuccess: (transaction: { reference?: string; trxref?: string }) => {
        onPaymentDone(transaction);
      },
      onClose: () => {
        console.log("Paystack modal closed by customer.");
      },
      onCancel: () => {
        console.log("Paystack payment cancelled.");
      },
    };

    if (typeof window.PaystackPop.setup === "function") {
      const handler = window.PaystackPop.setup(config);
      handler.openIframe();
    } else {
      const popup = new window.PaystackPop();
      popup.newTransaction(config);
    }
  };

  const handlePaymentSuccess = async (reference: string) => {
    setIsProcessing(true);
    setProcessingMessage("Verifying payment…");

    try {
      // 1. Verify payment with Paystack
      try {
        const verifyRes = await fetch("/api/payment/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyData?.verified) {
          console.warn("Payment verification returned unverified, proceeding anyway.");
        }
      } catch (vErr) {
        console.warn("Verify request error, proceeding with reference:", vErr);
      }

      setProcessingMessage("Saving your order…");

      // 2. Create order in Supabase

      const customerDeliverySummary =
        deliveryMethod === "pickup"
          ? `Self Atelier Pickup at No 1 Emem Close, Obio-Akpor, Port Harcourt`
          : `Delivery to ${address}, ${city}`;

      const orderPayload = {
        items: cart.map((item) => {
          const cv = item.selectedColor
            ? item.product.colorVariants?.find(
                (c) => c.name === item.selectedColor,
              )
            : null;
          const displayImg =
            cv && cv.images && cv.images.length > 0
              ? cv.images[0]
              : item.product.image;
          return {
            productId: item.product.id,
            productName: item.product.name,
            productImage: displayImg,
            selectedSize: item.selectedSize,
            selectedColor: item.selectedColor,
            price: cv?.price && cv.price > 0 ? cv.price : item.product.price,
            quantity: item.quantity,
          };
        }),
        subtotal,
        discount,
        shipping: shippingCost ?? 0,
        total,
        promoCode: discountApplied ? promoCode : undefined,
        status: "confirmed",
        customerNote: `Type: ${deliveryMethod === "pickup" ? "PICKUP" : "DELIVERY"} | Name: ${name} | Phone: ${phone} | Email: ${email} | Address: ${customerDeliverySummary} | Taxes & Processing: ${formatNaira(processingFee)} | Payment Ref: ${reference}`,
        customerEmail: email,
        customerName: name,
        customerPhone: phone,
      };

      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload),
      });

      const orderData = orderRes.ok ? await orderRes.json() : null;
      const orderNum =
        orderData?.orderNumber || `RA-${Date.now().toString().slice(-6)}`;
      setOrderNumber(orderNum);

      // Transition immediately to the Success Screen
      setStep("success");
      onOrderComplete(orderNum);
    } catch (err) {
      console.error("Post-payment processing error:", err);
      // Even if order save threw an error, generate order number so customer sees confirmation
      const fallbackOrderNum = `RA-${Date.now().toString().slice(-6)}`;
      setOrderNumber(fallbackOrderNum);
      setStep("success");
      onOrderComplete(fallbackOrderNum);
    } finally {
      setIsProcessing(false);
      setProcessingMessage("");
    }
  };

  const getItemPrice = (item: CartItem) => {
    if (item.selectedColor && item.product.colorVariants) {
      const cv = item.product.colorVariants.find(
        (c) => c.name.toLowerCase() === item.selectedColor?.toLowerCase(),
      );
      if (cv && cv.price !== undefined && cv.price > 0) return cv.price;
    }
    return item.product.price;
  };

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={step !== "success" && !isProcessing ? handleClose : undefined}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
      />

      <div className="relative w-full max-w-lg bg-[#FAF7F2] rounded-2xl overflow-hidden border border-[#2C2621]/20 shadow-2xl z-10">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#2C2621]/10 bg-[#F4EFEA] flex items-center justify-between">
          <div>
            <span className="text-[9px] tracking-[0.3em] uppercase text-[#8C7A6B] block font-semibold">
              RII AMOR SECURE CHECKOUT
            </span>
            <h2 className="font-serif text-lg tracking-[0.12em] uppercase font-semibold text-[#1E1B18]">
              {step === "details" && "YOUR DETAILS"}
              {step === "shipping" && "DELIVERY ADDRESS"}
              {step === "payment" && "ORDER SUMMARY"}
              {step === "success" && "ORDER CONFIRMED"}
            </h2>
          </div>
          {step !== "success" && !isProcessing && (
            <button
              onClick={handleClose}
              className="p-1.5 rounded-full hover:bg-[#EDE5DC] text-[#1E1B18] transition-colors"
            >
              <X className="w-5 h-5 stroke-[1.5]" />
            </button>
          )}
        </div>

        {/* Step indicators */}
        {step !== "success" && (
          <div className="flex items-center px-6 py-3 bg-[#F4EFEA] border-b border-[#2C2621]/10 gap-1">
            {(["details", "shipping", "payment"] as Step[]).map((s, i) => (
              <React.Fragment key={s}>
                <div
                  className={`flex items-center gap-1.5 text-[10px] tracking-wider uppercase font-semibold ${
                    step === s
                      ? "text-[#1E1B18]"
                      : ["details", "shipping", "payment"].indexOf(step) >
                          ["details", "shipping", "payment"].indexOf(s)
                        ? "text-[#2A4D33]"
                        : "text-[#8C7A6B]"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                      step === s
                        ? "bg-[#1E1B18] text-white"
                        : ["details", "shipping", "payment"].indexOf(step) >
                            ["details", "shipping", "payment"].indexOf(s)
                          ? "bg-[#2A4D33] text-white"
                          : "bg-[#DDD2C4] text-[#5C4D3C]"
                    }`}
                  >
                    {["details", "shipping", "payment"].indexOf(step) >
                    ["details", "shipping", "payment"].indexOf(s)
                      ? "✓"
                      : i + 1}
                  </span>
                  <span className="hidden sm:inline">
                    {s === "details"
                      ? "Details"
                      : s === "shipping"
                        ? "Shipping"
                        : "Payment"}
                  </span>
                </div>
                {i < 2 && (
                  <ChevronRight className="w-3 h-3 text-[#C5B5A1] mx-0.5" />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Processing overlay */}
        {isProcessing && (
          <div className="p-12 flex flex-col items-center justify-center text-center">
            <Loader2 className="w-10 h-10 animate-spin text-[#8C6D46] mb-4" />
            <p className="text-sm font-serif uppercase tracking-widest text-[#1E1B18]">
              {processingMessage}
            </p>
          </div>
        )}

        {/* ── STEP: Details ── */}
        {!isProcessing && step === "details" && (
          <form onSubmit={handleDetailsSubmit} className="p-6 space-y-4">
            <div>
              <label className="text-[10px] tracking-[0.2em] uppercase text-[#5C4D3C] block mb-1 font-semibold">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" />
                <input
                  required
                  type="text"
                  placeholder="e.g. Adaeze Okonkwo"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-white border border-[#2C2621]/20 rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#A89080] focus:outline-none focus:border-[#1E1B18] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] tracking-[0.2em] uppercase text-[#5C4D3C] block mb-1 font-semibold">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" />
                <input
                  required
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white border border-[#2C2621]/20 rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#A89080] focus:outline-none focus:border-[#1E1B18] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] tracking-[0.2em] uppercase text-[#5C4D3C] block mb-1 font-semibold">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" />
                <input
                  required
                  type="tel"
                  placeholder="08012345678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-white border border-[#2C2621]/20 rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#A89080] focus:outline-none focus:border-[#1E1B18] transition-colors"
                />
              </div>
            </div>

            {/* Cart mini summary */}
            <div className="bg-[#F4EFEA] rounded-xl p-4 space-y-2 border border-[#2C2621]/10">
              {cart.slice(0, 3).map((item) => (
                <div
                  key={`${item.product.id}-${item.selectedSize}`}
                  className="flex items-center gap-3"
                >
                  <div className="relative w-10 h-12 rounded-lg overflow-hidden shrink-0 border border-[#2C2621]/10">
                    <Image
                      src={item.product.image}
                      alt={item.product.name}
                      fill
                      sizes="40px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-serif font-semibold text-[#1E1B18] truncate">
                      {item.product.name}
                    </p>
                    <p className="text-[10px] text-[#8C7A6B]">
                      Size {item.selectedSize} · ×{item.quantity}
                    </p>
                  </div>
                  <span className="text-xs font-serif text-[#1E1B18] shrink-0">
                    {formatNaira(getItemPrice(item) * item.quantity)}
                  </span>
                </div>
              ))}
              {cart.length > 3 && (
                <p className="text-[10px] text-[#8C7A6B] text-center pt-1">
                  +{cart.length - 3} more item(s)
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#1E1B18] hover:bg-[#2C2621] text-[#FAF7F2] rounded-full text-xs tracking-[0.25em] uppercase font-semibold transition-all shadow-md mt-2 flex items-center justify-center gap-2"
            >
              CONTINUE TO SHIPPING <ChevronRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* ── STEP: Shipping / Pickup ── */}
        {!isProcessing && step === "shipping" && (
          <form onSubmit={handleShippingSubmit} className="p-6 space-y-4">
            {/* Delivery Method Toggle: Dispatch vs In-Store Atelier Pickup */}
            <div>
              <label className="text-[10px] tracking-[0.2em] uppercase text-[#5C4D3C] block mb-2 font-semibold">
                Fulfillment Method
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod("delivery")}
                  className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                    deliveryMethod === "delivery"
                      ? "border-[#1E1B18] bg-[#F4EFEA] ring-1 ring-[#1E1B18]"
                      : "border-[#2C2621]/15 bg-white hover:border-[#2C2621]/40"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#1E1B18]">
                    <Truck className="w-4 h-4 text-[#8C6D46]" />
                    <span>Doorstep Delivery</span>
                  </div>
                  <p className="text-[10px] text-[#736555] mt-1">
                    Pickdrop Instant Rider (PH) or Express Courier
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDeliveryMethod("pickup");
                    setShippingError("");
                  }}
                  className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                    deliveryMethod === "pickup"
                      ? "border-[#1E1B18] bg-[#F4EFEA] ring-1 ring-[#1E1B18]"
                      : "border-[#2C2621]/15 bg-white hover:border-[#2C2621]/40"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#1E1B18]">
                    <Store className="w-4 h-4 text-[#8C6D46]" />
                    <span>Atelier Pickup</span>
                  </div>
                  <p className="text-[10px] text-[#2A4D33] font-semibold mt-1">
                    FREE · Port Harcourt Studio
                  </p>
                </button>
              </div>
            </div>

            {/* If Pickup selected: Show Atelier Address Card */}
            {deliveryMethod === "pickup" ? (
              <div className="bg-[#FAF7F2] rounded-xl p-4 border border-[#2C2621]/15 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-[#8C6D46]">
                    Collection Point
                  </span>
                  <span className="text-[10px] uppercase font-bold text-[#2A4D33] px-2 py-0.5 rounded-full bg-[#2A4D33]/10">
                    Complimentary (₦0)
                  </span>
                </div>
                <h4 className="font-serif text-sm font-bold text-[#1E1B18]">
                  Rii Amor Port Harcourt Flagship
                </h4>
                <p className="text-xs text-[#5C4D3C] leading-relaxed">
                  No 1 Emem Close, off Elejiji Avenue, Obio-Akpor, Port
                  Harcourt, Rivers State.
                </p>
                <p className="text-[10px] text-[#8C7A6B] pt-1 border-t border-[#2C2621]/10">
                  Opening hours: Mon – Sat, 10:00 AM – 6:30 PM. Your package
                  will be prepared with archival wrapping ready for your
                  arrival.
                </p>
              </div>
            ) : (
              /* If Delivery selected: Show City Dropdown + Address Input */
              <>
                <div>
                  <label className="text-[10px] tracking-[0.2em] uppercase text-[#5C4D3C] block mb-1 font-semibold">
                    Destination City / State
                  </label>
                  <select
                    value={city}
                    onChange={(e) => {
                      const newCity = e.target.value;
                      setCity(newCity);
                      setShippingQuote(null);
                      if (address.trim().length >= 4) {
                        fetchQuote(address, newCity);
                      }
                    }}
                    className="w-full bg-white border border-[#2C2621]/20 rounded-xl px-4 py-2.5 text-sm text-[#1E1B18] focus:outline-none focus:border-[#1E1B18] transition-colors"
                  >
                    <optgroup label="Local Instant Dispatch (via Pickdrop)">
                      <option value="Port Harcourt">
                        Port Harcourt (Instant Rider Dispatch)
                      </option>
                    </optgroup>
                    <optgroup label="Interstate Express Delivery (via Insured Courier)">
                      <option value="Lagos">Lagos (Express 24-48 hrs)</option>
                      <option value="Abuja">Abuja (Express 24-48 hrs)</option>
                      <option value="Ibadan">Ibadan (48 hrs)</option>
                      <option value="Enugu">Enugu (24 hrs)</option>
                      <option value="Benin City">Benin City (24 hrs)</option>
                      <option value="Asaba">Asaba (24 hrs)</option>
                      <option value="Owerri">Owerri (24 hrs)</option>
                      <option value="Calabar">Calabar (24 hrs)</option>
                      <option value="Uyo">Uyo (24 hrs)</option>
                      <option value="Kano">
                        Kano (Priority Air 48-72 hrs)
                      </option>
                      <option value="Kaduna">
                        Kaduna (Priority Air 48-72 hrs)
                      </option>
                      <option value="Other States">
                        Other Nigerian States (Nationwide Express)
                      </option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] tracking-[0.2em] uppercase text-[#5C4D3C] block mb-1 font-semibold">
                    Delivery Address
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 w-4 h-4 text-[#8C7A6B]" />
                    <textarea
                      required={deliveryMethod === "delivery"}
                      rows={2}
                      placeholder="House number, street name, landmark…"
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        setShippingQuote(null);
                        setUseFixedShipping(false);
                      }}
                      className="w-full bg-white border border-[#2C2621]/20 rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#1E1B18] placeholder:text-[#A89080] focus:outline-none focus:border-[#1E1B18] transition-colors resize-none"
                    />
                  </div>
                </div>

                {!shippingQuote && subtotal < 250000 && !quotingShipping && (
                  <p className="text-[10px] text-[#8C7A6B] bg-[#F4EFEA] border border-[#2C2621]/10 rounded-lg px-3 py-2 text-center">
                    Type your delivery address above — delivery fee updates
                    automatically as you type.
                  </p>
                )}

                {quotingShipping && (
                  <div className="bg-[#FAF7F2] rounded-xl p-3 border border-[#2C2621]/10 text-xs text-[#5C4D3C] flex items-center justify-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8C6D46]" />
                    <span className="text-[11px] uppercase tracking-wider">
                      Calculating Delivery Rate…
                    </span>
                  </div>
                )}

                {shippingQuote && !quotingShipping && (
                  <div className="bg-[#F4EFEA] rounded-xl p-4 border border-[#2C2621]/10 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#5C4D3C] font-semibold tracking-wide uppercase">
                        {shippingQuote.isInterstate
                          ? `${shippingQuote.carrier || "Interstate Courier"}`
                          : "Pickdrop Instant Rider"}
                      </span>
                      <span className="font-serif text-sm font-semibold text-[#1E1B18]">
                        {subtotal >= 250000
                          ? "FREE"
                          : formatNaira(shippingQuote.price)}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#8C7A6B]">
                      {shippingQuote.isInterstate
                        ? `Estimated transit: ${shippingQuote.eta_description || "24-48 hrs"}`
                        : `${shippingQuote.distance_km || 6}km · ~${shippingQuote.eta_minutes || 30} min ETA`}
                    </p>
                    {subtotal >= 250000 && (
                      <p className="text-[10px] text-[#2A4D33] font-semibold">
                        ✓ Complimentary — covered by Rii Amor
                      </p>
                    )}
                  </div>
                )}

                {!shippingQuote && subtotal >= 250000 && (
                  <div className="bg-[#EDE5DC]/60 rounded-xl p-3 border border-[#2C2621]/10 text-xs text-[#2A4D33] font-semibold">
                    <Truck className="inline w-3.5 h-3.5 mr-1" />✓ You qualify
                    for complimentary shipping!
                  </div>
                )}
              </>
            )}

            {shippingError && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {shippingError}
              </p>
            )}

            <button
              type="submit"
              disabled={
                deliveryMethod === "delivery" &&
                (quotingShipping || (subtotal < 250000 && !shippingQuote))
              }
              className="w-full py-3 bg-[#1E1B18] hover:bg-[#2C2621] text-[#FAF7F2] rounded-full text-xs tracking-[0.25em] uppercase font-semibold transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {deliveryMethod === "delivery" &&
              subtotal < 250000 &&
              !shippingQuote ? (
                "GET QUOTE FIRST ↑"
              ) : (
                <>
                  REVIEW &amp; PAY <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setStep("details")}
              className="w-full text-center text-[10px] text-[#8C7A6B] hover:text-[#1E1B18] tracking-widest uppercase transition-colors"
            >
              ← Back to Details
            </button>
          </form>
        )}

        {/* ── STEP: Payment summary ── */}
        {!isProcessing && step === "payment" && (
          <div className="p-6 space-y-4">
            {/* Summary rows */}
            <div className="bg-[#F4EFEA] rounded-xl p-4 border border-[#2C2621]/10 space-y-2.5">
              <div className="text-[10px] tracking-[0.2em] uppercase text-[#8C7A6B] font-semibold mb-2">
                ORDER SUMMARY
              </div>
              <div className="flex justify-between text-xs text-[#5C4D3C]">
                <span>
                  Subtotal ({cart.reduce((n, i) => n + i.quantity, 0)} items)
                </span>
                <span className="font-serif text-[#1E1B18]">
                  {formatNaira(subtotal)}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-xs text-[#2A4D33]">
                  <span>Promo ({promoCode})</span>
                  <span className="font-serif">−{formatNaira(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-[#5C4D3C]">
                <span>
                  {deliveryMethod === "pickup" ? "Collection" : "Delivery"}
                </span>
                <span className="font-serif text-[#1E1B18]">
                  {deliveryMethod === "pickup"
                    ? "FREE (Atelier Pickup)"
                    : shippingCost === 0
                      ? "FREE"
                      : shippingCost === null
                        ? "Calculating…"
                        : formatNaira(shippingCost)}
                </span>
              </div>
              {processingFee > 0 && (
                <div className="flex justify-between text-xs text-[#5C4D3C]">
                  <span>Taxes &amp; Processing Fee</span>
                  <span className="font-serif text-[#1E1B18]">
                    {formatNaira(processingFee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-sm text-[#1E1B18] pt-2 border-t border-[#2C2621]/10">
                <span className="font-serif uppercase tracking-wider">
                  Total
                </span>
                <span className="font-serif text-lg">{formatNaira(total)}</span>
              </div>
            </div>

            {/* Customer info */}
            <div className="bg-white rounded-xl p-4 border border-[#2C2621]/10 space-y-1.5 text-xs text-[#5C4D3C]">
              <p>
                <span className="font-semibold text-[#1E1B18]">Name:</span>{" "}
                {name}
              </p>
              <p>
                <span className="font-semibold text-[#1E1B18]">Email:</span>{" "}
                {email}
              </p>
              <p>
                <span className="font-semibold text-[#1E1B18]">Phone:</span>{" "}
                {phone}
              </p>
              <p>
                <span className="font-semibold text-[#1E1B18]">
                  Fulfillment:
                </span>{" "}
                {deliveryMethod === "pickup" ? (
                  <span className="text-[#8C6D46] font-semibold">
                    In-Store Pickup (No 1 Emem Close, Port Harcourt)
                  </span>
                ) : (
                  <span>
                    {address}, {city}
                  </span>
                )}
              </p>
              {deliveryMethod === "delivery" && shippingQuote && (
                <p className="text-[#2A4D33]">
                  <Truck className="inline w-3.5 h-3.5 mr-1" />
                  {shippingQuote.isInterstate
                    ? `${shippingQuote.carrier} · ${shippingQuote.eta_description}`
                    : `Pickdrop live quote · ~${shippingQuote.eta_minutes || 30} min ETA`}
                </p>
              )}
            </div>

            <button
              onClick={handlePayWithPaystack}
              className="w-full py-3.5 bg-[#1E1B18] hover:bg-[#2C2621] text-[#FAF7F2] rounded-full text-xs tracking-[0.25em] uppercase font-bold transition-all shadow-lg flex items-center justify-center gap-2"
            >
              PAY {formatNaira(total)} SECURELY
            </button>

            <div className="flex items-center justify-center gap-2 text-[10px] text-[#8C7A6B] tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2A4D33]" />
              <span>Powered by Paystack · 256-bit encrypted</span>
            </div>

            <button
              type="button"
              onClick={() => setStep("shipping")}
              className="w-full text-center text-[10px] text-[#8C7A6B] hover:text-[#1E1B18] tracking-widest uppercase transition-colors"
            >
              ← Back to Shipping
            </button>
          </div>
        )}

        {/* ── STEP: Success ── */}
        {step === "success" && (
          <div className="p-10 text-center">
            <div className="w-16 h-16 rounded-full bg-[#2A4D33]/10 text-[#2A4D33] flex items-center justify-center mx-auto mb-5">
              <CheckCircle className="w-9 h-9" />
            </div>
            <h3 className="font-serif text-2xl uppercase font-semibold text-[#1E1B18] tracking-wide">
              GRAZIE! ORDER CONFIRMED
            </h3>
            <p className="text-xs text-[#736555] tracking-wide mt-3 max-w-xs mx-auto leading-relaxed">
              Your acquisition is being prepared with archival tissue. A
              confirmation will be sent to{" "}
              <strong className="text-[#1E1B18]">{email}</strong>.
            </p>
            {orderNumber && (
              <div className="mt-4 px-4 py-2 rounded-full bg-[#EDE5DC] border border-[#2C2621]/15 text-xs font-bold text-[#1E1B18] tracking-widest uppercase inline-block">
                Order #{orderNumber}
              </div>
            )}
            <div className="mt-4 p-3.5 bg-[#F4EFEA] rounded-xl text-xs text-[#5C4D3C] border border-[#2C2621]/10 space-y-1">
              <div className="flex items-center justify-center gap-1.5 font-semibold text-[#1E1B18]">
                {deliveryMethod === "pickup" ? (
                  <>
                    <Store className="w-4 h-4 text-[#8C6D46]" />
                    <span>In-Store Atelier Collection</span>
                  </>
                ) : (
                  <>
                    <Truck className="w-4 h-4 text-[#8C6D46]" />
                    <span>
                      {city.toLowerCase().includes("port harcourt")
                        ? "Pickdrop Instant Delivery Dispatch"
                        : `Insured Express Courier to ${city}`}
                    </span>
                  </>
                )}
              </div>
              <p className="text-[10px] text-[#8C7A6B]">
                {deliveryMethod === "pickup"
                  ? "Your order will be prepared at No 1 Emem Close, Obio-Akpor. We will notify you when it is ready for collection."
                  : "You will receive real-time SMS & email notifications when your parcel departs our Port Harcourt atelier."}
              </p>
            </div>
            <button
              onClick={handleClose}
              className="mt-6 px-8 py-2.5 bg-[#1E1B18] text-[#FAF7F2] rounded-full text-xs tracking-[0.2em] uppercase font-semibold hover:bg-[#8C6D46] transition-colors"
            >
              CONTINUE EXPLORING
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
