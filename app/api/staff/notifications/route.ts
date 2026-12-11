import { json, route } from "@/lib/api";
import { requireActor } from "@/lib/auth";
import { listNotifications, markNotificationsSeen } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** In-dashboard notifications for whoever is signed in (staff or admin). */
export const GET = route(async () => {
  const a = await requireActor();
  return json(await listNotifications(a.realm, a.id));
});
export const POST = route(async () => {
  const a = await requireActor();
  await markNotificationsSeen(a.realm, a.id);
  return json({ ok: true });
});
