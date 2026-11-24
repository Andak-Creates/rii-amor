import { NextResponse } from "next/server";
import { Order, OrderItem } from "@/data/products";
import {
  fetchOrdersFromSupabase,
  insertOrderToSupabase,
  updateOrderStatusInSupabase,
  decrementProductStockForOrder,
} from "@/lib/supabase";
import {
  sendCustomerOrderConfirmation,
  sendStoreNewOrderAlert,
  sendCustomerStatusUpdateEmail,
} from "@/lib/resend";

function generateOrderNumber(): string {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `RA-${datePart}-${rand}`;
}

// GET /api/orders — fetch all orders directly from Supabase
export async function GET() {
  try {
    const orders = await fetchOrdersFromSupabase();
    return NextResponse.json(orders);
  } catch (error) {
    console.error("Failed to fetch orders:", error);
    return NextResponse.json(
      { error: "Failed to fetch orders from database" },
      { status: 500 }
    );
  }
}

// POST /api/orders — insert order directly to Supabase
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const items: OrderItem[] = Array.isArray(body.items)
      ? body.items.map((item: Record<string, unknown>) => ({
          productId: String(item.productId || ""),
          productName: String(item.productName || ""),
          productImage: String(item.productImage || ""),
          selectedSize: String(item.selectedSize || ""),
          selectedColor: item.selectedColor ? String(item.selectedColor) : undefined,
          price: Number(item.price) || 0,
          quantity: Number(item.quantity) || 1,
        }))
      : [];

    if (items.length === 0) {
      return NextResponse.json({ error: "No items in order" }, { status: 400 });
    }

    const order: Order = {
      id: `order-${Date.now()}`,
      orderNumber: generateOrderNumber(),
      items,
      subtotal: Number(body.subtotal) || 0,
      discount: Number(body.discount) || 0,
      shipping: Number(body.shipping) || 0,
      total: Number(body.total) || 0,
      promoCode: body.promoCode || undefined,
      status: "confirmed",
      customerNote: body.customerNote || undefined,
      createdAt: new Date().toISOString(),
    };

    const saved = await insertOrderToSupabase(order);
    if (!saved) {
      console.warn("Supabase order insert failed; returning order response.");
    }

    // Automatically decrement product stock and mark out-of-stock if 0
    decrementProductStockForOrder(order.items).catch((err) =>
      console.error("Failed to decrement inventory:", err)
    );

    // Trigger emails via Resend in the background (non-blocking)
    const customerEmail = body.customerEmail || (() => {
      const match = body.customerNote?.match(/Email:\s*([^|]+)/i);
      return match ? match[1].trim() : undefined;
    })();

    const emailContext = {
      order,
      customerEmail,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
    };

    // Send customer order confirmation & admin new order notification
    Promise.allSettled([
      sendCustomerOrderConfirmation(emailContext),
      sendStoreNewOrderAlert(emailContext),
    ]).catch((e) => console.error("Error triggering Resend new order emails:", e));

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error("Failed to create order:", error);
    return NextResponse.json(
      { error: "Failed to create order in database" },
      { status: 500 }
    );
  }
}

// PATCH /api/orders — update order status and optional customer note in Supabase
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    if (!body.id || !body.status) {
      return NextResponse.json(
        { error: "Order id and status are required" },
        { status: 400 }
      );
    }

    const success = await updateOrderStatusInSupabase(
      body.id,
      body.status,
      body.customerNote
    );
    if (!success) {
      return NextResponse.json(
        { error: "Failed to update order status in database" },
        { status: 500 }
      );
    }

    // Attempt to notify the customer about the status update
    try {
      const allOrders = await fetchOrdersFromSupabase();
      const updatedOrder = allOrders.find((o) => o.id === body.id);
      if (updatedOrder) {
        const note = body.customerNote || updatedOrder.customerNote;
        const emailMatch = note?.match(/Email:\s*([^|]+)/i);
        const customerEmail = emailMatch ? emailMatch[1].trim() : undefined;
        if (customerEmail) {
          sendCustomerStatusUpdateEmail(
            { ...updatedOrder, customerNote: note, status: body.status },
            customerEmail,
            body.status
          ).catch((e) => console.error("Resend status email error:", e));
        }
      }
    } catch (notifyErr) {
      console.warn("Could not send status update email:", notifyErr);
    }

    return NextResponse.json({ id: body.id, status: body.status, success: true });
  } catch (error) {
    console.error("Failed to update order:", error);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
