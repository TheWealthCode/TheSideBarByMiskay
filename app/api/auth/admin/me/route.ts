import { json, route } from "@/lib/api";
import { currentAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const a = await currentAdmin();
  return json({ actor: a ? { id: a.id, name: a.name, realm: a.realm, role: a.role, perms: [...a.perms], isOwner: a.isOwner } : null });
});
