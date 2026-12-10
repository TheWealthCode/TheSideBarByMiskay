import { json, route } from "@/lib/api";
import { getMenuPayload } from "@/lib/menu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => json(await getMenuPayload()));
