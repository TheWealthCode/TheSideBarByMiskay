import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { createResetToken, requireAdmin } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { audit, getAccount } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Owner generates a one-hour password-reset link and sends it to the person (e.g. on WhatsApp). */
export const POST = route(async (req) => {
  const me = await requireAdmin(true);
  const { realm, id } = await body(req, z.object({ realm: z.enum(["customer", "staff", "admin"]), id: z.string() }));
  const acct = await getAccount(realm, id);
  if (!acct) throw new ApiError(404, "Account not found.");
  const token = await createResetToken(realm, id);
  const origin = req.headers.get("origin") ?? "";
  await audit(me, "account.reset-link", acct.email);
  return json({ url: `${origin}/reset?token=${token}`, expiresInMinutes: 60 });
});
