import { json, route } from "@/lib/api";
import { requireActor } from "@/lib/auth";
import { allowedFor, listActiveOrders, listOrders, staffView } from "@/lib/orders";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/staff/orders?active=1            -> live board (all non-final orders)
 * GET /api/staff/orders?status=completed,rejected&q=&from=&to=&limit=   -> history / search
 * The staff UI polls the active list every few seconds.
 */
export const GET = route(async (req) => {
  const actor = await requireActor("orders.view");
  const u = new URL(req.url);
  const num = (k: string) => {
    const v = u.searchParams.get(k);
    if (!v) return undefined;
    const n = /^\d+$/.test(v) ? Number(v) : Date.parse(v);
    return Number.isNaN(n) ? undefined : n;
  };
  let orders;
  if (u.searchParams.get("active")) {
    orders = await listActiveOrders();
  } else {
    const statuses = (u.searchParams.get("status") ?? "")
      .split(",")
      .filter((s): s is OrderStatus => (ORDER_STATUSES as string[]).includes(s));
    orders = await listOrders({
      statuses: statuses.length ? statuses : undefined,
      q: u.searchParams.get("q") ?? undefined,
      from: num("from"),
      to: num("to"),
      limit: Number(u.searchParams.get("limit")) || 100,
    });
  }
  return json({
    serverTime: Date.now(),
    orders: orders.map((o) => ({ ...staffView(o, actor), allowed: allowedFor(o, actor) })),
  });
});
