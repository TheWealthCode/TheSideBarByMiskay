import { json, route } from "@/lib/api";
import { endSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = route(async () => {
  await endSession("customer");
  return json({ ok: true });
});
