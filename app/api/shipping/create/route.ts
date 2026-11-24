import { NextResponse } from "next/server";

const PICKDROP_BASE_URL =
  process.env.PICKDROP_BASE_URL ||
  "https://idnjsnumdmxrzgbtkgeg.supabase.co/functions/v1/partner-api";
const PICKDROP_API_KEY = process.env.PICKDROP_API_KEY || "";

const DEFAULT_PICKUP = {
  address:
    process.env.PICKDROP_PICKUP_ADDRESS ||
    "No 1 Emem Close, off Elejiji Avenue, Obio-Akpor, Port Harcourt, Rivers State",
  city: process.env.PICKDROP_PICKUP_CITY || "Port Harcourt",
  lat: Number(process.env.PICKDROP_PICKUP_LAT) || 4.8450,
  lng: Number(process.env.PICKDROP_PICKUP_LNG) || 7.0750,
  phone: process.env.PICKDROP_PICKUP_PHONE || "08012345678",
  name: process.env.PICKDROP_PICKUP_NAME || "Rii Amor Atelier",
};

function pickdropHeaders(idempotencyKey: string) {
  return {
    Authorization: `Bearer ${PICKDROP_API_KEY}`,
    "Content-Type": "application/json",
    "Idempotency-Key": idempotencyKey,
  };
}

// POST /api/shipping/create — book a Pickdropr delivery for Rii Amor
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      quoteId,
      orderNumber,
      pickupPhone,
      pickupName,
      dropoffPhone,
      dropoffName,
      itemDescription,
      city,
      pickup,
      dropoff,
    } = body;

    if (!dropoffPhone || !itemDescription) {
      return NextResponse.json(
        { error: "dropoffPhone and itemDescription are required" },
        { status: 400 }
      );
    }

    const cleanPhone = String(dropoffPhone).replace(/\D/g, "");
    const formattedDropoffPhone =
      cleanPhone.length >= 10 ? cleanPhone.slice(-11) : "08012345678";

    const payload: Record<string, unknown> = {
      external_reference: orderNumber || `RA-${Date.now()}`,
      pickup: {
        contact_phone: pickupPhone || DEFAULT_PICKUP.phone,
        contact_name: pickupName || DEFAULT_PICKUP.name,
      },
      dropoff: {
        contact_phone: formattedDropoffPhone,
        ...(dropoffName ? { contact_name: dropoffName } : {}),
      },
      item_description: itemDescription,
    };

    if (quoteId) {
      payload.quote_id = quoteId;
    } else {
      payload.city = city || DEFAULT_PICKUP.city;
      payload.pickup = {
        ...(payload.pickup as object),
        address: pickup?.address || DEFAULT_PICKUP.address,
        lat: Number(pickup?.lat) || DEFAULT_PICKUP.lat,
        lng: Number(pickup?.lng) || DEFAULT_PICKUP.lng,
      };
      payload.dropoff = {
        ...(payload.dropoff as object),
        address: dropoff?.address || "",
        lat: Number(dropoff?.lat) || 4.8156,
        lng: Number(dropoff?.lng) || 7.0498,
      };
    }

    const idempotencyKey = `ria-${orderNumber || Date.now()}`.slice(0, 100);

    const res = await fetch(`${PICKDROP_BASE_URL}/v1/deliveries`, {
      method: "POST",
      headers: pickdropHeaders(idempotencyKey),
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      console.error("Pickdrop delivery create error:", res.status, data);
      return NextResponse.json(
        {
          error: data?.error?.message || data?.message || "Failed to create delivery",
          details: data,
        },
        { status: res.status }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("Shipping create exception:", error);
    return NextResponse.json(
      { error: "Internal server error while creating delivery" },
      { status: 500 }
    );
  }
}
