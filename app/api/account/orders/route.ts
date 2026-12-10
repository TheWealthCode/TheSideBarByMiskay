import { json, route } from "@/lib/api";
import { requireCustomer } from "@/lib/auth";
import { customerView, listOrders } from "@/lib/orders";
import { getSettings } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const me = await requireCustomer();
  const [orders, settings] = await Promise.all([listOrders({ userId: me.id, limit: 100 }), getSettings()]);
  return json({ orders: orders.map((o) => customerView(o, settings)) });
});
