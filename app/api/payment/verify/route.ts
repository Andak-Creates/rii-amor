import { NextResponse } from "next/server";

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || "";

// POST /api/payment/verify — verify a Paystack transaction
export async function POST(request: Request) {
  try {
    const { reference } = await request.json();

    if (!reference) {
      return NextResponse.json(
        { error: "Payment reference is required" },
        { status: 400 },
      );
    }

    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      },
    );

    const data = await res.json();

    if (!res.ok || !data.status) {
      console.error("Paystack verify error:", res.status, data);
      return NextResponse.json(
        {
          error: data?.message || "Payment verification failed",
          verified: false,
        },
        { status: 400 },
      );
    }

    const txn = data.data;
    // Paystack returns status: "success" on completed transactions
    const paid =
      txn?.status === "success" &&
      (txn?.gateway_response?.toLowerCase() === "successful" ||
        txn?.gateway_response?.toLowerCase() === "approved" ||
        txn?.gateway_response?.toLowerCase()?.includes("success") ||
        !txn?.gateway_response);

    return NextResponse.json({
      verified: paid,
      status: txn?.status,
      amount: txn?.amount, // in kobo
      reference: txn?.reference,
      channel: txn?.channel,
      currency: txn?.currency,
      paidAt: txn?.paid_at,
      customerEmail: txn?.customer?.email,
      customerName: txn?.customer?.first_name
        ? `${txn.customer.first_name} ${txn.customer.last_name || ""}`.trim()
        : undefined,
      metadata: txn?.metadata,
    });
  } catch (error) {
    console.error("Payment verify exception:", error);
    return NextResponse.json(
      { error: "Internal server error during payment verification" },
      { status: 500 },
    );
  }
}
