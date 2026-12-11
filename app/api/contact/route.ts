import { z } from "zod";
import { body, clientIp, json, route } from "@/lib/api";
import { addMessage, pushNotification, rateLimit } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = route(async (req) => {
  await rateLimit(`contact:${clientIp(req)}`, 5, 3600);
  const m = await body(
    req,
    z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email().max(120),
      phone: z.string().max(25).optional(),
      message: z.string().trim().min(5).max(2000),
    }),
  );
  await addMessage(m);
  await pushNotification("admin", { kind: "account", title: "New contact message", body: `${m.name}: ${m.message.slice(0, 80)}` });
  return json({ ok: true }, 201);
});
