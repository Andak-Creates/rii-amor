import { NextResponse } from "next/server";
import {
  fetchPromoCodesFromSupabase,
  createPromoCodeInSupabase,
  updatePromoCodeInSupabase,
  deletePromoCodeFromSupabase,
} from "@/lib/supabase";

// GET /api/promo-codes
export async function GET() {
  const promos = await fetchPromoCodesFromSupabase();
  return NextResponse.json(promos, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

// POST /api/promo-codes
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = String(body.code || "").trim().toUpperCase();
    const discountType = body.discount_type === "flat" ? "flat" : "percentage";
    const discountValue = Number(body.discount_value);
    const minOrderAmount = body.min_order_amount
      ? Number(body.min_order_amount)
      : null;
    const expiresAt = body.expires_at ? String(body.expires_at) : null;

    if (!code) {
      return NextResponse.json(
        { error: "Promo code is required." },
        { status: 400 }
      );
    }

    if (!discountValue || discountValue <= 0) {
      return NextResponse.json(
        { error: "Discount value must be greater than 0." },
        { status: 400 }
      );
    }

    if (discountType === "percentage" && discountValue > 100) {
      return NextResponse.json(
        { error: "Percentage discount cannot exceed 100%." },
        { status: 400 }
      );
    }

    const { data, error } = await createPromoCodeInSupabase({
      code,
      discount_type: discountType,
      discount_value: discountValue,
      min_order_amount: minOrderAmount,
      expires_at: expiresAt,
    });

    if (error || !data) {
      return NextResponse.json(
        { error: error || "Failed to create promo code." },
        { status: 400 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    console.error("Failed to create promo code:", err);
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}

// PATCH /api/promo-codes
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ error: "Promo ID required." }, { status: 400 });
    }

    const ok = await updatePromoCodeInSupabase(String(body.id), {
      active: Boolean(body.active),
    });

    if (!ok) {
      return NextResponse.json(
        { error: "Failed to update promo code." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

// DELETE /api/promo-codes?id=...
export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Promo ID required." }, { status: 400 });
  }

  const ok = await deletePromoCodeFromSupabase(id);
  if (!ok) {
    return NextResponse.json(
      { error: "Failed to delete promo code." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
