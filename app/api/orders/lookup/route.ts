import { NextResponse } from "next/server";
import { fetchOrdersFromSupabase } from "@/lib/supabase";

// GET /api/orders/lookup?phone=08101432389
// Returns orders where the customer_note contains the given phone number.
// No auth — customers identify themselves by phone. Only their own orders are returned.
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPhone = (searchParams.get("phone") || "").replace(/\D/g, "").slice(-10);

    if (!rawPhone || rawPhone.length < 7) {
      return NextResponse.json(
        { error: "A valid phone number is required" },
        { status: 400 }
      );
    }

    const all = await fetchOrdersFromSupabase();

    // Match orders where customerNote contains the last 10 digits of the phone
    const matched = all.filter((o) => {
      if (!o.customerNote) return false;
      const noteDigits = o.customerNote.replace(/\D/g, "");
      return noteDigits.includes(rawPhone);
    });

    // Strip internal admin fields before sending to customer
    const safe = matched.map((o) => ({
      orderNumber: o.orderNumber,
      status: o.status,
      items: o.items,
      subtotal: o.subtotal,
      discount: o.discount,
      shipping: o.shipping,
      total: o.total,
      createdAt: o.createdAt,
      // Only expose type (PICKUP/DELIVERY) and city — not payment refs or PDR IDs
      deliveryType: o.customerNote?.includes("Type: DELIVERY") ? "DELIVERY" : "PICKUP",
      deliveryCity: (() => {
        const m = o.customerNote?.match(/Address:\s*[^|]*,\s*([^|]+)/i);
        return m ? m[1].trim() : "Port Harcourt";
      })(),
    }));

    return NextResponse.json(safe);
  } catch (error) {
    console.error("Order lookup error:", error);
    return NextResponse.json(
      { error: "Failed to look up orders" },
      { status: 500 }
    );
  }
}
