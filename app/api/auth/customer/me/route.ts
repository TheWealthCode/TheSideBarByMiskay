import { json, route } from "@/lib/api";
import { currentAccount } from "@/lib/auth";
import { publicAccount } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const a = await currentAccount("customer");
  return json({ account: a ? publicAccount(a) : null });
});
