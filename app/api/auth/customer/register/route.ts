import { z } from "zod";
import { body, clientIp, json, route } from "@/lib/api";
import { checkPasswordStrength, hashPassword, startSession } from "@/lib/auth";
import { isValidPhone } from "@/lib/format";
import { ApiError } from "@/lib/errors";
import { createAccount, publicAccount, pushNotification, rateLimit } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  await rateLimit(`register:${clientIp(req)}`, 10, 3600);
  const d = await body(
    req,
    z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().email().max(120), phone: z.string().max(25).optional(), password: z.string() }),
  );
  checkPasswordStrength(d.password);
  if (d.phone && !isValidPhone(d.phone)) throw new ApiError(400, "Please enter a valid phone number.");
  const acct = await createAccount({ realm: "customer", name: d.name, email: d.email, phone: d.phone, passwordHash: await hashPassword(d.password) });
  await startSession("customer", acct.id);
  await pushNotification("admin", { kind: "account", title: "New customer account", body: acct.name });
  return json({ account: publicAccount(acct) }, 201);
});
