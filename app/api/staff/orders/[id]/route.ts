import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { requireActor } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { addStaffNote, allowedFor, getOrder, markPayment, staffView, transitionOrder } from "@/lib/orders";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async (_req, ctx) => {
  const actor = await requireActor("orders.view");
  const o = await getOrder(ctx.params.id);
  if (!o) throw new ApiError(404, "Order not found.");
  return json({ order: { ...staffView(o, actor), allowed: allowedFor(o, actor) } });
});

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("transition"), to: z.enum(ORDER_STATUSES as [OrderStatus, ...OrderStatus[]]), note: z.string().max(300).optional() }),
  z.object({ action: z.literal("note"), text: z.string().trim().min(1).max(500) }),
  z.object({ action: z.literal("payment"), payment: z.enum(["paid", "refunded"]), note: z.string().max(300).optional() }),
]);

/** One endpoint for every order change: status transition, internal note, payment received / refunded. */
export const POST = route(async (req, ctx) => {
  const actor = await requireActor("orders.view");
  const d = await body(req, schema);
  const id = ctx.params.id;
  let order;
  if (d.action === "transition") order = await transitionOrder(id, d.to, actor, { note: d.note });
  else if (d.action === "note") order = await addStaffNote(id, d.text, actor);
  else order = await markPayment(id, d.payment, actor, d.note);
  return json({ order: { ...staffView(order, actor), allowed: allowedFor(order, actor) } });
});
