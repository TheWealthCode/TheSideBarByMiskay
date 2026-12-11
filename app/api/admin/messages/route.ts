import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { deleteMessage, listMessages, setMessageRead } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  return json({ messages: await listMessages() });
});
export const POST = route(async (req) => {
  await requireAdmin();
  const { id, read } = await body(req, z.object({ id: z.string(), read: z.boolean() }));
  await setMessageRead(id, read);
  return json({ ok: true });
});
export const DELETE = route(async (req) => {
  await requireAdmin();
  await deleteMessage(new URL(req.url).searchParams.get("id") ?? "");
  return json({ ok: true });
});
