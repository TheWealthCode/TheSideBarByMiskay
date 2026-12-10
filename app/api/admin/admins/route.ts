import { body, json, route } from "@/lib/api";
import { checkPasswordStrength, hashPassword, requireAdmin } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { adminAccountSchema } from "@/lib/schemas";
import { audit, createAccount, deleteAccount, getAccount, listAccounts, publicAccount, updateAccount } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Account management is owner-only.
export const GET = route(async () => {
  await requireAdmin(true);
  return json({ accounts: (await listAccounts("admin")).map(publicAccount) });
});

export const POST = route(async (req) => {
  const me = await requireAdmin(true);
  const d = await body(req, adminAccountSchema);
  if (d.id) {
    const patch: Record<string, unknown> = { name: d.name, email: d.email, role: d.role, status: d.status };
    if ("permissions" in d) patch.permissions = (d as { permissions: string[] }).permissions;
    if ("phone" in d) patch.phone = (d as { phone?: string }).phone;
    if (d.password) {
      checkPasswordStrength(d.password);
      patch.passwordHash = await hashPassword(d.password);
    }
    if ("admin" === "admin" && d.id === me.id && (d.status !== "active" || d.role !== "owner")) throw new ApiError(400, "You can't demote or suspend your own account.");
    const acct = await updateAccount("admin", d.id, patch);
    await audit(me, "admin.account.update", acct.email);
    return json({ account: publicAccount(acct) });
  }
  if (!d.password) throw new ApiError(400, "Set a password for the new account.");
  checkPasswordStrength(d.password);
  const acct = await createAccount({
    realm: "admin",
    name: d.name,
    email: d.email,
    role: d.role,
    passwordHash: await hashPassword(d.password),
    ...("permissions" in d ? { permissions: (d as { permissions: string[] }).permissions } : {}),
    ...("phone" in d ? { phone: (d as { phone?: string }).phone } : {}),
    status: d.status,
  });
  await audit(me, "admin.account.create", acct.email, { role: acct.role });
  return json({ account: publicAccount(acct) }, 201);
});

export const DELETE = route(async (req) => {
  const me = await requireAdmin(true);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (id === me.id) throw new ApiError(400, "You can't delete your own account.");
  const acct = await getAccount("admin", id);
  await deleteAccount("admin", id);
  await audit(me, "admin.account.delete", acct?.email ?? id);
  return json({ ok: true });
});
