import { json, route } from "@/lib/api";
import { getAvailabilityPayload } from "@/lib/menu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lightweight live availability — the customer menu polls this so staff changes show up within seconds. */
export const GET = route(async () => json(await getAvailabilityPayload()));
