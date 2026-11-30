import { NextResponse } from "next/server";
import { findPromoCodeInSupabase } from "@/lib/supabase";
import { formatNaira } from "@/lib/currency";

// POST /api/promo-codes/validate
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = String(body.code || "").trim().toUpperCase();
    const subtotal = Number(body.subtotal) || 0;

    if (!code) {
      return NextResponse.json(
        { valid: false, error: "Please enter a promo code." },
        { status: 400 }
      );
    }

    const promo = await findPromoCodeInSupabase(code);

    if (!promo) {
      return NextResponse.json(
        { valid: false, error: "Invalid promo code." },
        { status: 404 }
      );
    }

    if (!promo.active) {
      return NextResponse.json(
        { valid: false, error: "This promo code is currently inactive." },
        { status: 400 }
      );
    }

    if (promo.expires_at) {
      // Compare end of expiry date
      const expiry = new Date(promo.expires_at);
      expiry.setHours(23, 59, 59, 999);
      if (Date.now() > expiry.getTime()) {
        return NextResponse.json(
          { valid: false, error: "This promo code has expired." },
          { status: 400 }
        );
      }
    }

    if (promo.min_order_amount && subtotal < promo.min_order_amount) {
      return NextResponse.json(
        {
          valid: false,
          error: `Minimum order of ${formatNaira(promo.min_order_amount)} required for this code.`,
        },
        { status: 400 }
      );
    }

    let discountAmount = 0;
    if (promo.discount_type === "percentage") {
      discountAmount = Math.round((subtotal * promo.discount_value) / 100);
    } else {
      discountAmount = Math.min(subtotal, Math.round(promo.discount_value));
    }

    return NextResponse.json({
      valid: true,
      code: promo.code,
      discount_type: promo.discount_type,
      discount_value: promo.discount_value,
      discountAmount,
      label:
        promo.discount_type === "percentage"
          ? `${promo.discount_value}% OFF`
          : `${formatNaira(promo.discount_value)} OFF`,
    });
  } catch (err) {
    console.error("Promo validation error:", err);
    return NextResponse.json(
      { valid: false, error: "Could not validate promo code." },
      { status: 500 }
    );
  }
}
