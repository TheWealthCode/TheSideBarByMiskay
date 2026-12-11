import { z } from "zod";
import { body, clientIp, json, route } from "@/lib/api";
import { login } from "@/lib/auth";
import { publicAccount } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  const { email, password } = await body(req, z.object({ email: z.string().trim().email().max(120), password: z.string().min(1).max(128) }));
  const acct = await login("customer", email, password, clientIp(req));
  return json({ account: publicAccount(acct) });
});
