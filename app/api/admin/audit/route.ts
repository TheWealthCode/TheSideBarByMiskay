import { json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { listAudit } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin(true);
  return json({ entries: await listAudit(300) });
});
