import { z } from "zod";
import { body, clientIp, json, route } from "@/lib/api";
import { consumeResetToken } from "@/lib/auth";
import { rateLimit } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Complete a password reset using a link issued by the owner (/admin → Accounts → Reset link). */
export const POST = route(async (req) => {
  await rateLimit(`reset:${clientIp(req)}`, 10, 3600);
  const { token, password } = await body(req, z.object({ token: z.string().min(20).max(100), password: z.string().min(8).max(128) }));
  const realm = await consumeResetToken(token, password);
  return json({ ok: true, realm });
});
