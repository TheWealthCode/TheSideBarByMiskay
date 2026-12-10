import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { checkPasswordStrength, hashPassword, requireCustomer, verifyPassword } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { isValidPhone } from "@/lib/format";
import { publicAccount, updateAccount } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => json({ account: publicAccount(await requireCustomer()) }));

export const PATCH = route(async () => {
  throw new ApiError(405, "Use PUT.");
});

export const PUT = route(async (req) => {
  const me = await requireCustomer();
  const d = await body(
    req,
    z.object({
      name: z.string().trim().min(2).max(80).optional(),
      phone: z.string().max(25).optional(),
      currentPassword: z.string().optional(),
      newPassword: z.string().optional(),
    }),
  );
  const patch: Record<string, unknown> = {};
  if (d.name) patch.name = d.name;
  if (d.phone !== undefined) {
    if (d.phone && !isValidPhone(d.phone)) throw new ApiError(400, "Please enter a valid phone number.");
    patch.phone = d.phone;
  }
  if (d.newPassword) {
    if (!d.currentPassword || !(await verifyPassword(d.currentPassword, me.passwordHash))) throw new ApiError(400, "Your current password is incorrect.");
    checkPasswordStrength(d.newPassword);
    patch.passwordHash = await hashPassword(d.newPassword);
  }
  const acct = await updateAccount("customer", me.id, patch);
  return json({ account: publicAccount(acct) });
});
