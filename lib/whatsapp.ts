import { formatDateTime, naira, normalizePhone } from "./format";
import type { Order, OrderStatus, Settings } from "./types";

export function waLink(numberDigits: string, text?: string): string {
  const n = normalizePhone(numberDigits);
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** The message the customer sends to the restaurant when checking out. Payment is arranged in that chat. */
export function buildOrderMessage(order: Order, settings: Settings): string {
  const L: string[] = [];
  L.push(`Hello ${settings.business.name}! I just placed an order on your website.`);
  L.push("");
  L.push(`*Order ${order.id}*`);
  L.push("");
  for (const it of order.items) {
    const name = it.variantName ? `${it.name} (${it.variantName})` : it.name;
    L.push(`• ${it.qty} × ${name} — ${naira(it.lineTotal)}`);
    for (const o of it.options) L.push(`    – ${o.group}: ${o.choice}`);
    if (it.removed.length) L.push(`    – No: ${it.removed.join(", ")}`);
    if (it.note) L.push(`    – Note: ${it.note}`);
  }
  L.push("");
  L.push(`Subtotal: ${naira(order.totals.subtotal)}`);
  if (order.totals.discount) L.push(`Discount${order.totals.couponCode ? ` (${order.totals.couponCode})` : ""}: -${naira(order.totals.discount)}`);
  if (order.fulfilment.type === "delivery") {
    L.push(`Delivery: ${order.totals.deliveryFee ? naira(order.totals.deliveryFee) : settings.fulfilment.delivery.feeNote || "to be confirmed"}`);
  }
  L.push(`*Total: ${naira(order.totals.total)}*`);
  L.push("");
  if (order.fulfilment.type === "delivery") {
    L.push("*Delivery*");
    L.push([order.fulfilment.address, order.fulfilment.area, order.fulfilment.landmark].filter(Boolean).join(", "));
  } else {
    L.push("*Pickup*");
    L.push(
      order.fulfilment.pickupTime
        ? `Pickup time: ${formatDateTime(new Date(order.fulfilment.pickupTime).getTime())}`
        : `Pickup: ${order.fulfilment.estimate}`,
    );
  }
  L.push("");
  L.push(`Name: ${order.customer.name}`);
  L.push(`Phone: ${order.customer.phone}`);
  if (order.notes) L.push(`Notes: ${order.notes}`);
  L.push("");
  L.push("Please send the payment details so I can pay. Thank you!");
  return L.join("\n");
}

const STATUS_TEXT: Partial<Record<OrderStatus, (o: Order, s: Settings) => string>> = {
  confirmed: (o) => `Hi ${o.customer.name.split(" ")[0]}, your order ${o.id} is confirmed.`,
  processing: (o) => `Hi ${o.customer.name.split(" ")[0]}, we've started preparing order ${o.id}.`,
  ready: (o) => `Hi ${o.customer.name.split(" ")[0]}, order ${o.id} is ready.`,
  dispatched: (o) => `Hi ${o.customer.name.split(" ")[0]}, order ${o.id} is on its way to you.`,
  awaiting_pickup: (o, s) => `Hi ${o.customer.name.split(" ")[0]}, order ${o.id} is ready for pickup at ${s.business.name}.`,
  completed: (o, s) => `Hi ${o.customer.name.split(" ")[0]}, thanks for ordering from ${s.business.name}! Order ${o.id} is complete.`,
  rejected: (o) =>
    `Hi ${o.customer.name.split(" ")[0]}, sorry — we can't take order ${o.id}${o.rejectionReason ? ` (${o.rejectionReason})` : ""}. ${
      o.payment.status === "refund_due" ? "Your payment will be refunded." : ""
    }`.trim(),
  cancelled: (o) =>
    `Hi ${o.customer.name.split(" ")[0]}, order ${o.id} has been cancelled. ${o.payment.status === "refund_due" ? "Your payment will be refunded." : ""}`.trim(),
};

/** A ready-to-send WhatsApp message from staff to the customer about their order. */
export function staffToCustomerLink(order: Order, settings: Settings, extra?: string): string {
  let text = (STATUS_TEXT[order.status]?.(order, settings) ?? `Hi ${order.customer.name.split(" ")[0]}, an update on order ${order.id}.`);
  if (order.status === "pending" || order.payment.status === "unpaid") {
    if (order.status !== "rejected" && order.status !== "cancelled") {
      text += ` Total to pay: ${naira(order.totals.total)}.`;
    }
  }
  if (extra) text += ` ${extra}`;
  return waLink(order.customer.phone, text);
}
