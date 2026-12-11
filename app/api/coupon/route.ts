import { z } from "zod";
import { body, clientIp, json, route } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { getCoupon, rateLimit } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Preview a coupon against the cart subtotal. The real discount is recalculated when the order is created. */
export const POST = route(async (req) => {
  await rateLimit(`coupon:${clientIp(req)}`, 30, 600);
  const { code, subtotal } = await body(req, z.object({ code: z.string().min(1).max(40), subtotal: z.number().min(0) }));
  const c = await getCoupon(code);
  if (!c || !c.active || (c.expiresAt && c.expiresAt < Date.now())) throw new ApiError(400, "That coupon code isn't valid.");
  if (subtotal < c.minOrder) throw new ApiError(400, `This coupon needs a minimum order of ₦${c.minOrder.toLocaleString("en-NG")}.`);
  const discount = c.type === "percent" ? Math.round((subtotal * Math.min(c.value, 100)) / 100) : Math.min(c.value, subtotal);
  return json({ code: c.code, discount, description: c.description ?? "" });
});
