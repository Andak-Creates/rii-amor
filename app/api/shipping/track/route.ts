import { NextResponse } from "next/server";

const PICKDROP_BASE_URL =
  process.env.PICKDROP_BASE_URL ||
  "https://idnjsnumdmxrzgbtkgeg.supabase.co/functions/v1/partner-api";
const PICKDROP_API_KEY = process.env.PICKDROP_API_KEY || "";

// GET /api/shipping/track?id=PDR... — fetch full live status, rider info, timeline, and tracking link
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const deliveryId = searchParams.get("id");

    if (!deliveryId) {
      return NextResponse.json(
        { error: "Delivery ID parameter 'id' is required" },
        { status: 400 }
      );
    }

    const res = await fetch(
      `${PICKDROP_BASE_URL}/v1/deliveries/${encodeURIComponent(deliveryId)}`,
      {
        headers: {
          Authorization: `Bearer ${PICKDROP_API_KEY}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        {
          error: data?.error?.message || "Delivery details currently unavailable",
          status: "dispatched",
        },
        { status: res.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Tracking API error:", error);
    return NextResponse.json(
      { error: "Internal server error fetching tracking details" },
      { status: 500 }
    );
  }
}
