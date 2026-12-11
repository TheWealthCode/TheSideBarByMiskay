import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { audit, listAccounts, publicAccount, updateAccount } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  return json({ customers: (await listAccounts("customer")).map(publicAccount) });
});
export const POST = route(async (req) => {
  const a = await requireAdmin();
  const { id, status } = await body(req, z.object({ id: z.string(), status: z.enum(["active", "suspended"]) }));
  const acct = await updateAccount("customer", id, { status });
  await audit(a, `customer.${status}`, acct.email);
  return json({ customer: publicAccount(acct) });
});
