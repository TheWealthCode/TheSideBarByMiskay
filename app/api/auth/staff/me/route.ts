import { json, route } from "@/lib/api";
import { currentActor } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Who is signed in to the staff tools (a staff member, or an admin using them). */
export const GET = route(async () => {
  const a = await currentActor();
  return json({ actor: a ? { id: a.id, name: a.name, realm: a.realm, role: a.role, perms: [...a.perms], isOwner: a.isOwner } : null });
});
