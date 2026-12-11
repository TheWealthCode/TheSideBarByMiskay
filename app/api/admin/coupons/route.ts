import { body, json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { couponSchema } from "@/lib/schemas";
import { audit, deleteCoupon, listCoupons, saveCoupon } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  return json({ coupons: await listCoupons() });
});
export const POST = route(async (req) => {
  const a = await requireAdmin();
  const d = await body(req, couponSchema);
  await saveCoupon({ ...d, expiresAt: d.expiresAt ?? null, usageLimit: d.usageLimit ?? null });
  await audit(a, "coupon.save", d.code.toUpperCase());
  return json({ ok: true });
});
export const DELETE = route(async (req) => {
  const a = await requireAdmin();
  const code = new URL(req.url).searchParams.get("code") ?? "";
  await deleteCoupon(code);
  await audit(a, "coupon.delete", code);
  return json({ ok: true });
});
