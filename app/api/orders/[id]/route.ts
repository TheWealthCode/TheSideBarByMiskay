import { z } from "zod";
import { body, clientIp, json, route } from "@/lib/api";
import { currentAccount } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { normalizePhone } from "@/lib/format";
import { customerView, getOrder, transitionOrder } from "@/lib/orders";
import { getSettings, rateLimit } from "@/lib/store";
import type { Actor, Order } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorise(req: Request, id: string): Promise<Order> {
  await rateLimit(`track:${clientIp(req)}`, 60, 600);
  const order = await getOrder(id);
  const user = await currentAccount("customer");
  const phone = new URL(req.url).searchParams.get("phone");
  const ok = !!order && ((user && order.customer.userId === user.id) || (phone && normalizePhone(phone) === order.customer.phone));
  // 404 either way so order numbers can't be probed
  if (!order || !ok) throw new ApiError(404, "We couldn't find that order. Check the order number and phone number.");
  return order;
}

/** Track an order: the owner (signed in) or anyone with the order number + the phone used at checkout. */
export const GET = route(async (req, ctx) => {
  const order = await authorise(req, ctx.params.id);
  return json({ order: customerView(order, await getSettings()) });
});

const customerActor: Actor = { realm: "staff", id: "customer", name: "Customer", role: "customer", perms: new Set(["orders.cancel"]), isOwner: false };

/** A customer may cancel their own order while it's still waiting for confirmation and unpaid. */
export const POST = route(async (req, ctx) => {
  const order = await authorise(req, ctx.params.id);
  await body(req, z.object({ action: z.literal("cancel") }));
  if (order.status !== "pending" || order.payment.status !== "unpaid") {
    throw new ApiError(409, "This order can no longer be cancelled online. Please message us on WhatsApp.");
  }
  const updated = await transitionOrder(order.id, "cancelled", customerActor, { note: "Cancelled by customer" });
  return json({ order: customerView(updated, await getSettings()) });
});
