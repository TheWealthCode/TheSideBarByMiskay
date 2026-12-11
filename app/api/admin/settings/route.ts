import { body, json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { settingsSectionsSchema } from "@/lib/schemas";
import { audit, getSettings, saveSettings } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  return json({ settings: await getSettings() });
});

/** Send one or more complete sections, e.g. { "fulfilment": {...} }. Each section is validated, then replaced. */
export const PUT = route(async (req) => {
  const a = await requireAdmin();
  const patch = await body(req, settingsSectionsSchema);
  const cur = await getSettings();
  const next = { ...cur, ...patch } as typeof cur;
  await saveSettings(next);
  await audit(a, "settings.update", Object.keys(patch).join(","));
  return json({ settings: next });
});
