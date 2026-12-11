import { json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { lagosDateKey } from "@/lib/format";
import { getInventoryView } from "@/lib/menu";
import { listOrders } from "@/lib/orders";
import { listMessages, listAccounts } from "@/lib/store";
import { ACTIVE_STATUSES } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  const now = Date.now();
  const [orders, inv, messages, customers] = await Promise.all([listOrders({ from: now - 30 * 86400000, limit: 500 }), getInventoryView(), listMessages(), listAccounts("customer")]);
  const today = lagosDateKey(now);
  const revenue = (list: typeof orders) => list.filter((o) => o.payment.status === "paid").reduce((s, o) => s + o.totals.total, 0);
  const todays = orders.filter((o) => lagosDateKey(o.createdAt) === today);
  const series: { date: string; orders: number; revenue: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const key = lagosDateKey(now - i * 86400000);
    const day = orders.filter((o) => lagosDateKey(o.createdAt) === key && o.status !== "rejected" && o.status !== "cancelled");
    series.push({ date: key, orders: day.length, revenue: revenue(day) });
  }
  const items: Record<string, { name: string; qty: number; revenue: number }> = {};
  for (const o of orders) {
    if (o.status === "rejected" || o.status === "cancelled") continue;
    for (const l of o.items) {
      items[l.productId] ??= { name: l.name, qty: 0, revenue: 0 };
      items[l.productId].qty += l.qty;
      items[l.productId].revenue += l.lineTotal;
    }
  }
  const valid = orders.filter((o) => o.status !== "rejected" && o.status !== "cancelled");
  const byStatus: Record<string, number> = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
  return json({
    today: { orders: todays.length, revenue: revenue(todays) },
    last30: { orders: valid.length, revenue: revenue(orders), avgOrder: valid.length ? Math.round(valid.reduce((s, o) => s + o.totals.total, 0) / valid.length) : 0 },
    active: orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).length,
    pendingConfirmation: orders.filter((o) => o.status === "pending").length,
    awaitingPayment: orders.filter((o) => o.payment.status === "unpaid" && ACTIVE_STATUSES.includes(o.status)).length,
    refundsDue: orders.filter((o) => o.payment.status === "refund_due").length,
    split: { delivery: valid.filter((o) => o.fulfilment.type === "delivery").length, pickup: valid.filter((o) => o.fulfilment.type === "pickup").length },
    byStatus,
    series,
    topItems: Object.values(items).sort((a, b) => b.qty - a.qty).slice(0, 8),
    lowStock: inv.ingredients.filter((i) => i.low).map((i) => ({ id: i.id, name: i.name, qty: i.qty, unit: i.unit })),
    unavailable: { ingredients: inv.ingredients.filter((i) => i.status !== "available").length, products: inv.products.filter((p) => p.status !== "available").length },
    unreadMessages: messages.filter((m) => !m.read).length,
    customers: customers.length,
  });
});
