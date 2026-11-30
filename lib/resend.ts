import { Resend } from "resend";
import { Order } from "@/data/products";
import { formatNaira } from "@/lib/currency";

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const FROM_EMAIL =
  process.env.EMAIL_FROM || "Rii Amor Atelier <onboarding@resend.dev>";
const STORE_NOTIFICATION_EMAIL =
  process.env.STORE_NOTIFICATION_EMAIL || process.env.ADMIN_EMAIL || "";

// Public hosted logo URL on Supabase storage (guaranteed to render in all email clients)
const LOGO_URL =
  "https://sypxbucrlhyqxkxfartw.supabase.co/storage/v1/object/public/product-images/rii-amor-logo.png";

interface OrderEmailContext {
  order: Order;
  customerEmail?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryType?: "PICKUP" | "DELIVERY";
  deliveryAddress?: string;
}

function parseCustomerNote(note?: string) {
  if (!note) return {};
  const typeMatch = note.match(/Type:\s*([^|]+)/i);
  const nameMatch = note.match(/Name:\s*([^|]+)/i);
  const phoneMatch = note.match(/Phone:\s*([^|]+)/i);
  const addressMatch = note.match(/Address:\s*([^|]+)/i);

  return {
    deliveryType: typeMatch
      ? (typeMatch[1].trim().toUpperCase() as "PICKUP" | "DELIVERY")
      : undefined,
    customerName: nameMatch ? nameMatch[1].trim() : undefined,
    customerPhone: phoneMatch ? phoneMatch[1].trim() : undefined,
    deliveryAddress: addressMatch ? addressMatch[1].trim() : undefined,
  };
}

/**
 * 1. Send Order Confirmation Email to Customer
 */
export async function sendCustomerOrderConfirmation(
  context: OrderEmailContext
) {
  if (!resend) {
    console.warn("Resend API key not configured. Skipping customer confirmation email.");
    return { success: false, reason: "NO_API_KEY" };
  }

  const { order } = context;
  const parsed = parseCustomerNote(order.customerNote);
  const customerEmail = context.customerEmail;
  const customerName = context.customerName || parsed.customerName || "Esteemed Client";
  const customerPhone = context.customerPhone || parsed.customerPhone || "";
  const deliveryType = context.deliveryType || parsed.deliveryType || "DELIVERY";
  const deliveryAddress = context.deliveryAddress || parsed.deliveryAddress || "Port Harcourt";

  if (!customerEmail) {
    console.warn("No customer email provided for order confirmation.");
    return { success: false, reason: "NO_RECIPIENT" };
  }

  const itemsHtml = order.items
    .map(
      (item) => `
      <tr style="border-bottom: 1px solid #EAE2D7;">
        <td style="padding: 12px 0;">
          <strong style="color: #1E1B18; font-size: 14px;">${item.productName}</strong>
          <div style="font-size: 12px; color: #736555; margin-top: 4px;">
            Size: <strong>${item.selectedSize}</strong>
            ${item.selectedColor ? ` | Color: <strong>${item.selectedColor}</strong>` : ""}
            | Qty: <strong>${item.quantity}</strong>
          </div>
        </td>
        <td style="padding: 12px 0; text-align: right; color: #1E1B18; font-weight: 600; font-size: 14px;">
          ${formatNaira(item.price * item.quantity)}
        </td>
      </tr>
    `
    )
    .join("");

  const fulfillmentDetailsHtml =
    deliveryType === "PICKUP"
      ? `
      <div style="background-color: #EDE5DC; border-radius: 8px; padding: 16px; margin: 20px 0; border: 1px solid #D7CABE;">
        <p style="margin: 0 0 6px 0; font-weight: bold; color: #1E1B18; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">
          🏛 Pick Up in Store
        </p>
        <p style="margin: 0; color: #5C4D3C; font-size: 13px; line-height: 1.5;">
          <strong>Rii Amor Store Address:</strong><br />
          No 1 Emem Close, off Elejiji Avenue, Obio-Akpor, Port Harcourt, Rivers State.<br />
          <em>We will send you another email as soon as your package is ready for pick up! Please bring your Order #${order.orderNumber}.</em>
        </p>
      </div>
    `
      : `
      <div style="background-color: #EDE5DC; border-radius: 8px; padding: 16px; margin: 20px 0; border: 1px solid #D7CABE;">
        <p style="margin: 0 0 6px 0; font-weight: bold; color: #1E1B18; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">
          📦 Delivery Address
        </p>
        <p style="margin: 0; color: #5C4D3C; font-size: 13px; line-height: 1.5;">
          ${deliveryAddress}
        </p>
      </div>
    `;

  const siteUrl = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://riiamor.com";
  const trackingPhoneDigits = customerPhone.replace(/\D/g, "");
  const trackingUrl = trackingPhoneDigits
    ? `${siteUrl}/orders?phone=${encodeURIComponent(trackingPhoneDigits)}`
    : `${siteUrl}/orders`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Order Confirmed - Rii Amor</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF7F2; margin: 0; padding: 40px 15px;">
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #EAE2D7; overflow: hidden; box-shadow: 0 4px 20px rgba(44, 38, 33, 0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #1E1B18; padding: 32px 20px; text-align: center;">
              <table align="center" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                <tr>
                  <td align="center">
                    <img src="${LOGO_URL}" alt="Rii Amor" width="60" height="60" style="display: block; margin: 0 auto 10px auto; object-fit: contain;" />
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <h1 style="color: #FAF7F2; font-size: 22px; letter-spacing: 0.25em; text-transform: uppercase; margin: 0; font-weight: 700;">
                      RII AMOR
                    </h1>
                    <p style="color: #C9A87C; font-size: 10px; letter-spacing: 0.25em; text-transform: uppercase; margin: 6px 0 0 0; font-weight: 500;">
                      Port Harcourt, Nigeria
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 32px 28px;">
              <p style="color: #8C6D46; font-size: 12px; letter-spacing: 0.15em; text-transform: uppercase; margin: 0 0 6px 0; font-weight: 700;">
                Thank You For Your Order!
              </p>
              <h2 style="color: #1E1B18; font-size: 20px; margin: 0 0 16px 0; font-weight: 700;">
                Order Confirmed: #${order.orderNumber}
              </h2>
              <p style="color: #5C4D3C; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
                Hello ${customerName}, we have received your payment and your order is now being processed by our team.
              </p>

              ${fulfillmentDetailsHtml}

              <!-- Items Table -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin: 24px 0 16px 0; border-collapse: collapse;">
                <thead>
                  <tr style="border-bottom: 2px solid #1E1B18;">
                    <th style="text-align: left; padding-bottom: 8px; font-size: 11px; letter-spacing: 0.15em; text-transform: uppercase; color: #8C7A6B;">Item</th>
                    <th style="text-align: right; padding-bottom: 8px; font-size: 11px; letter-spacing: 0.15em; text-transform: uppercase; color: #8C7A6B;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsHtml}
                </tbody>
              </table>

              <!-- Financial Summary -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 16px; font-size: 13px; color: #5C4D3C;">
                <tr>
                  <td style="padding: 6px 0;">Subtotal</td>
                  <td style="padding: 6px 0; text-align: right; color: #1E1B18; font-weight: 500;">${formatNaira(order.subtotal)}</td>
                </tr>
                ${
                  order.discount > 0
                    ? `<tr>
                        <td style="padding: 6px 0; color: #2A4D33;">Discount Applied</td>
                        <td style="padding: 6px 0; text-align: right; color: #2A4D33; font-weight: 500;">-${formatNaira(order.discount)}</td>
                      </tr>`
                    : ""
                }
                <tr>
                  <td style="padding: 6px 0;">${deliveryType === "PICKUP" ? "Store Pick Up" : "Delivery"}</td>
                  <td style="padding: 6px 0; text-align: right; color: #1E1B18; font-weight: 500;">
                    ${order.shipping === 0 ? "FREE" : formatNaira(order.shipping)}
                  </td>
                </tr>
                ${
                  order.total > (order.subtotal - order.discount + order.shipping)
                    ? `<tr>
                        <td style="padding: 6px 0;">Taxes &amp; Processing Fee</td>
                        <td style="padding: 6px 0; text-align: right; color: #1E1B18; font-weight: 500;">
                          ${formatNaira(order.total - (order.subtotal - order.discount + order.shipping))}
                        </td>
                      </tr>`
                    : ""
                }
                ${
                  order.total > (order.subtotal - order.discount + order.shipping)
                    ? `<tr>
                        <td style="padding: 6px 0;">Taxes &amp; Processing Fee</td>
                        <td style="padding: 6px 0; text-align: right; color: #1E1B18; font-weight: 500;">
                          ${formatNaira(order.total - (order.subtotal - order.discount + order.shipping))}
                        </td>
                      </tr>`
                    : ""
                }
                <tr style="border-top: 2px solid #1E1B18; font-size: 16px;">
                  <td style="padding: 14px 0; font-weight: bold; color: #1E1B18;">Total Paid</td>
                  <td style="padding: 14px 0; text-align: right; font-weight: bold; color: #1E1B18;">
                    ${formatNaira(order.total)}
                  </td>
                </tr>
              </table>

              <div style="margin-top: 30px; text-align: center;">
                <p style="font-size: 12px; color: #8C7A6B; margin-bottom: 12px;">
                  You can track your order status anytime using your phone number on our website:
                </p>
                <a href="${trackingUrl}" style="display: inline-block; background-color: #1E1B18; color: #FAF7F2; padding: 12px 28px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.15em; text-decoration: none;">
                  Track My Order
                </a>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F4EFEA; padding: 20px; text-align: center; border-top: 1px solid #EAE2D7; font-size: 11px; color: #8C7A6B; line-height: 1.5;">
              Rii Amor Store · Obio-Akpor, Port Harcourt, Rivers State<br />
              Need help? Reach out on Instagram: @rii.amor
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  try {
    const res = await resend.emails.send({
      from: FROM_EMAIL,
      to: customerEmail,
      subject: `Order Confirmed #${order.orderNumber} — Rii Amor`,
      html,
    });
    return { success: true, data: res };
  } catch (error) {
    console.error("Resend customer confirmation send error:", error);
    return { success: false, error };
  }
}

/**
 * 2. Send New Order Alert to the Store Owner / Admin
 */
export async function sendStoreNewOrderAlert(context: OrderEmailContext) {
  if (!resend) {
    console.warn("Resend API key not configured. Skipping admin alert email.");
    return { success: false, reason: "NO_API_KEY" };
  }

  if (!STORE_NOTIFICATION_EMAIL) {
    console.warn("STORE_NOTIFICATION_EMAIL not set. Skipping admin alert email.");
    return { success: false, reason: "NO_ADMIN_EMAIL" };
  }

  const { order } = context;
  const parsed = parseCustomerNote(order.customerNote);
  const customerName = context.customerName || parsed.customerName || "Customer";
  const customerPhone = context.customerPhone || parsed.customerPhone || "—";
  const customerEmail = context.customerEmail || "—";
  const deliveryType = context.deliveryType || parsed.deliveryType || "DELIVERY";
  const deliveryAddress = context.deliveryAddress || parsed.deliveryAddress || "Port Harcourt";

  const itemsList = order.items
    .map(
      (item) =>
        `• ${item.quantity}x ${item.productName} (Size: ${item.selectedSize}${
          item.selectedColor ? `, Color: ${item.selectedColor}` : ""
        }) - ${formatNaira(item.price * item.quantity)}`
    )
    .join("<br />");

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family: sans-serif; background-color: #F9F9F9; padding: 20px; color: #222;">
        <div style="max-width: 550px; background: #fff; padding: 24px; border-radius: 8px; border: 1px solid #ddd; margin: auto;">
          <h2 style="color: #1E1B18; margin-top: 0;">✨ New Order: #${order.orderNumber}</h2>
          <p style="font-size: 15px; margin-bottom: 20px;">
            A customer just completed payment for an order on your website!
          </p>

          <div style="background: #FAF7F2; padding: 14px; border-radius: 6px; margin-bottom: 20px; font-size: 13px; line-height: 1.6;">
            <strong>Customer:</strong> ${customerName}<br />
            <strong>Phone:</strong> <a href="tel:${customerPhone}">${customerPhone}</a><br />
            <strong>Email:</strong> ${customerEmail}<br />
            <strong>Fulfillment:</strong> <span style="font-weight: bold; color: ${deliveryType === "PICKUP" ? "#2A4D33" : "#8C6D46"};">${deliveryType === "PICKUP" ? "IN-STORE PICKUP" : "DOORSTEP DELIVERY"}</span><br />
            ${deliveryType === "DELIVERY" ? `<strong>Address:</strong> ${deliveryAddress}<br />` : ""}
            <strong>Total Paid:</strong> <span style="font-size: 16px; font-weight: bold;">${formatNaira(order.total)}</span>
          </div>

          <h3 style="font-size: 14px; text-transform: uppercase; color: #777;">Items:</h3>
          <div style="font-size: 13px; line-height: 1.6; margin-bottom: 24px;">
            ${itemsList}
          </div>

          <div style="text-align: center;">
            <a href="${process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://riiamor.com"}/admin" style="background: #1E1B18; color: #fff; text-decoration: none; padding: 10px 20px; border-radius: 6px; font-size: 13px; font-weight: bold;">
              Open Admin Dashboard
            </a>
          </div>
        </div>
      </body>
    </html>
  `;

  try {
    const res = await resend.emails.send({
      from: FROM_EMAIL,
      to: STORE_NOTIFICATION_EMAIL,
      subject: `🚨 New Order #${order.orderNumber} (${formatNaira(order.total)}) — ${customerName}`,
      html,
    });
    return { success: true, data: res };
  } catch (error) {
    console.error("Resend store alert send error:", error);
    return { success: false, error };
  }
}

/**
 * 3. Send Order Status Update Email to Customer (e.g. Shipped / Ready for pickup / Delivered)
 */
export async function sendCustomerStatusUpdateEmail(
  order: Order,
  customerEmail: string,
  newStatus: Order["status"]
) {
  if (!resend || !customerEmail) return { success: false };

  const parsed = parseCustomerNote(order.customerNote);
  const customerName = parsed.customerName || "Esteemed Client";
  const customerPhone = parsed.customerPhone || "";
  const isPickup = parsed.deliveryType === "PICKUP";

  let statusTitle = "Order Update";
  let statusMessage = `Your order #${order.orderNumber} status has been updated to ${newStatus}.`;

  if (newStatus === "shipped") {
    if (isPickup) {
      statusTitle = "Your Package is Ready for Pickup!";
      statusMessage =
        "Your order is packed and ready! You can come to our store at No 1 Emem Close, Obio-Akpor, Port Harcourt to pick it up.";
    } else {
      statusTitle = "Your Order is on the Way!";
      statusMessage =
        "Good news! Your order has been dispatched and is currently on its way to your delivery address.";
    }
  } else if (newStatus === "delivered") {
    statusTitle = isPickup ? "Order Picked Up - Thank You!" : "Delivered - Thank You!";
    statusMessage =
      "Your order has been completed. Thank you for shopping with Rii Amor! We hope you love your new piece.";
  }

  const siteUrl = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://riiamor.com";
  const trackingPhoneDigits = customerPhone.replace(/\D/g, "");
  const trackingUrl = trackingPhoneDigits
    ? `${siteUrl}/orders?phone=${encodeURIComponent(trackingPhoneDigits)}`
    : `${siteUrl}/orders`;

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF7F2; padding: 40px 15px; margin: 0;">
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 550px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #EAE2D7; overflow: hidden; box-shadow: 0 4px 20px rgba(44, 38, 33, 0.05); margin: auto;">
          <!-- Header -->
          <tr>
            <td style="background-color: #1E1B18; padding: 30px 20px; text-align: center;">
              <img src="${LOGO_URL}" alt="Rii Amor" width="56" height="56" style="display: block; margin: 0 auto 10px auto; object-fit: contain;" />
              <h1 style="color: #FAF7F2; font-size: 20px; letter-spacing: 0.25em; text-transform: uppercase; margin: 0; font-weight: 700;">
                RII AMOR
              </h1>
              <p style="color: #C9A87C; font-size: 9px; letter-spacing: 0.3em; text-transform: uppercase; margin: 6px 0 0 0;">
                Port Harcourt, Nigeria
              </p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px 28px;">
              <span style="display: inline-block; background-color: #FAF7F2; border: 1px solid #EAE2D7; color: #8C6D46; font-size: 10px; font-weight: 600; letter-spacing: 0.15em; text-transform: uppercase; padding: 4px 12px; border-radius: 999px; margin-bottom: 14px;">
                Status Update
              </span>
              <h2 style="font-size: 20px; color: #1E1B18; margin: 0 0 16px 0; font-weight: 700;">${statusTitle}</h2>
              <p style="color: #5C4D3C; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
                Hello ${customerName},<br /><br />
                ${statusMessage}
              </p>
              <div style="background-color: #EDE5DC; border-radius: 10px; padding: 16px; margin: 20px 0; font-size: 13px; border: 1px solid #D7CABE;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="color: #8C7A6B; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em;">Order Number</td>
                    <td style="text-align: right; font-weight: bold; color: #1E1B18; font-family: monospace;">#${order.orderNumber}</td>
                  </tr>
                  <tr>
                    <td style="color: #8C7A6B; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; padding-top: 8px;">Total Amount</td>
                    <td style="text-align: right; font-weight: bold; color: #1E1B18; font-size: 15px; padding-top: 8px;">${formatNaira(order.total)}</td>
                  </tr>
                </table>
              </div>
              <div style="text-align: center; margin-top: 30px;">
                <a href="${trackingUrl}" style="display: inline-block; background-color: #1E1B18; color: #FAF7F2; padding: 12px 28px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.15em; text-decoration: none;">
                  Track Order
                </a>
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #F4EFEA; padding: 18px; text-align: center; border-top: 1px solid #EAE2D7; font-size: 11px; color: #8C7A6B; line-height: 1.5;">
              Rii Amor Store · Obio-Akpor, Port Harcourt<br />
              Instagram: @rii.amor
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  try {
    const res = await resend.emails.send({
      from: FROM_EMAIL,
      to: customerEmail,
      subject: `${statusTitle} — Order #${order.orderNumber}`,
      html,
    });
    return { success: true, data: res };
  } catch (error) {
    console.error("Resend status update send error:", error);
    return { success: false, error };
  }
}
