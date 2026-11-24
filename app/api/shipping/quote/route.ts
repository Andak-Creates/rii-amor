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
  lat: Number(process.env.PICKDROP_PICKUP_LAT) || 4.845,
  lng: Number(process.env.PICKDROP_PICKUP_LNG) || 7.075,
};

// Standard interstate express courier rates from Port Harcourt (via GIG Logistics / DHL / Speedaf)
const INTERSTATE_RATES: Record<
  string,
  { price: number; eta: string; carrier: string }
> = {
  Lagos: { price: 6500, eta: "24-48 hrs", carrier: "Interstate Courier Express" },
  Abuja: { price: 7000, eta: "24-48 hrs", carrier: "Interstate Courier Express" },
  Ibadan: { price: 7000, eta: "48 hrs", carrier: "Interstate Courier Express" },
  Enugu: { price: 5000, eta: "24 hrs", carrier: "Regional Express Dispatch" },
  "Benin City": { price: 5500, eta: "24 hrs", carrier: "Regional Express Dispatch" },
  Asaba: { price: 5000, eta: "24 hrs", carrier: "Regional Express Dispatch" },
  Owerri: { price: 4500, eta: "24 hrs", carrier: "Regional Express Dispatch" },
  Calabar: { price: 5000, eta: "24 hrs", carrier: "Regional Express Dispatch" },
  Uyo: { price: 4500, eta: "24 hrs", carrier: "Regional Express Dispatch" },
  Kano: { price: 8500, eta: "48-72 hrs", carrier: "Nationwide Priority Air" },
  Kaduna: { price: 8000, eta: "48-72 hrs", carrier: "Nationwide Priority Air" },
};

const DEFAULT_INTERSTATE = {
  price: 7500,
  eta: "48-72 hrs",
  carrier: "Nationwide Priority Courier",
};

// Common neighborhood coordinates in Port Harcourt for fast, accurate geocoding
const PH_AREAS: Record<string, { lat: number; lng: number }> = {
  gra: { lat: 4.8197, lng: 7.0012 },
  "gra phase 1": { lat: 4.815, lng: 7.005 },
  "gra phase 2": { lat: 4.8197, lng: 7.0012 },
  "peter odili": { lat: 4.8021, lng: 7.0423 },
  woji: { lat: 4.8189, lng: 7.0543 },
  elelenwo: { lat: 4.8372, lng: 7.0702 },
  elejiji: { lat: 4.845, lng: 7.075 },
  "obio akpor": { lat: 4.845, lng: 7.035 },
  "d-line": { lat: 4.8052, lng: 7.0084 },
  dline: { lat: 4.8052, lng: 7.0084 },
  "trans amadi": { lat: 4.8142, lng: 7.0315 },
  "trans-amadi": { lat: 4.8142, lng: 7.0315 },
  "old gra": { lat: 4.775, lng: 7.012 },
  choba: { lat: 4.8983, lng: 6.9142 },
  uniport: { lat: 4.9015, lng: 6.921 },
  rumuokoro: { lat: 4.8694, lng: 6.9854 },
  rumuola: { lat: 4.8385, lng: 6.9951 },
  rumuodara: { lat: 4.8542, lng: 7.0354 },
  "ada george": { lat: 4.8398, lng: 6.9654 },
  artillery: { lat: 4.8354, lng: 7.0289 },
  "oil mill": { lat: 4.8512, lng: 7.0645 },
  "stadium road": { lat: 4.8305, lng: 7.0189 },
  "mile 1": { lat: 4.7895, lng: 7.0052 },
  "mile 2": { lat: 4.795, lng: 7.008 },
  "mile 3": { lat: 4.802, lng: 7.01 },
  "mile 4": { lat: 4.815, lng: 7.015 },
  diobu: { lat: 4.795, lng: 7.005 },
  alakahia: { lat: 4.885, lng: 6.925 },
  rukpokwu: { lat: 4.885, lng: 7.005 },
  borokiri: { lat: 4.755, lng: 7.028 },
  agip: { lat: 4.825, lng: 6.975 },
};

async function resolveCoordinates(
  address: string,
  city: string
): Promise<{ lat: number; lng: number }> {
  const normAddress = address.toLowerCase();

  for (const [key, coords] of Object.entries(PH_AREAS)) {
    if (normAddress.includes(key)) {
      return coords;
    }
  }

  try {
    const query = `${address}, ${city}, Nigeria`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        query
      )}&format=json&limit=1`,
      {
        headers: { "User-Agent": "RiiAmorStore/1.0 (contact@rii-amor.com)" },
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (res.ok) {
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const item = results[0];
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        if (!isNaN(lat) && !isNaN(lng)) {
          return { lat, lng };
        }
      }
    }
  } catch {
    // fallback below
  }

  return DEFAULT_PICKUP;
}

function pickdropHeaders(idempotencyKey?: string) {
  const h: Record<string, string> = {
    Authorization: `Bearer ${PICKDROP_API_KEY}`,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) h["Idempotency-Key"] = idempotencyKey;
  return h;
}

// POST /api/shipping/quote — get a delivery price quote
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { city, pickup, dropoff } = body;

    const targetCity = (city || DEFAULT_PICKUP.city).trim();
    const dropoffAddress = dropoff?.address;

    if (!dropoffAddress) {
      return NextResponse.json(
        { error: "dropoff.address is required" },
        { status: 400 }
      );
    }

    const isPortHarcourt =
      targetCity.toLowerCase().replace(/\s+/g, "") === "portharcourt";

    // ── 1. If destination is Port Harcourt: Use Pickdrop Live Partner API ──
    if (isPortHarcourt) {
      let dropoffLat = Number(dropoff?.lat);
      let dropoffLng = Number(dropoff?.lng);

      if (isNaN(dropoffLat) || isNaN(dropoffLng) || !dropoffLat || !dropoffLng) {
        const resolved = await resolveCoordinates(dropoffAddress, targetCity);
        dropoffLat = resolved.lat;
        dropoffLng = resolved.lng;
      }

      const pickupPayload = {
        address: pickup?.address || DEFAULT_PICKUP.address,
        lat: Number(pickup?.lat) || DEFAULT_PICKUP.lat,
        lng: Number(pickup?.lng) || DEFAULT_PICKUP.lng,
      };

      const dropoffPayload = {
        address: dropoffAddress,
        lat: dropoffLat,
        lng: dropoffLng,
      };

      try {
        const res = await fetch(`${PICKDROP_BASE_URL}/v1/quotes`, {
          method: "POST",
          headers: pickdropHeaders(),
          body: JSON.stringify({
            city: "Port Harcourt",
            pickup: pickupPayload,
            dropoff: dropoffPayload,
          }),
        });

        const data = await res.json();

        if (res.ok && data?.price) {
          return NextResponse.json({
            ...data,
            carrier: "Pickdropr Instant Rider",
            isInterstate: false,
          });
        }
      } catch (pdrErr) {
        console.warn("Pickdropr live quote API error, using local fallback:", pdrErr);
      }

      // Safe local fallback for Port Harcourt if Pickdropr has momentary downtime
      return NextResponse.json({
        quote_id: `pdr-local-${Date.now()}`,
        price: 3500,
        currency: "NGN",
        distance_km: 6.5,
        eta_minutes: 30,
        carrier: "Pickdrop Local Dispatch",
        isInterstate: false,
      });
    }

    // ── 2. If destination is Another State: Use Interstate Courier Matrix ──
    const interstate =
      INTERSTATE_RATES[targetCity] || DEFAULT_INTERSTATE;

    return NextResponse.json({
      quote_id: `interstate-${Date.now()}`,
      price: interstate.price,
      currency: "NGN",
      distance_km: null,
      eta_minutes: null,
      eta_description: interstate.eta,
      carrier: interstate.carrier,
      isInterstate: true,
      note: `Delivery to ${targetCity} is handled via insured express interstate courier.`,
    });
  } catch (error) {
    console.error("Shipping quote exception:", error);
    return NextResponse.json(
      { error: "Internal server error while fetching shipping quote" },
      { status: 500 }
    );
  }
}
