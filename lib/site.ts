// Server-side helpers for pages: settings with a safe fallback when Redis isn't configured yet (e.g. first deploy).
import { redisConfigured } from "./redis";
import { defaultSettings } from "./seed";
import { getSettings } from "./store";
import type { Settings } from "./types";

export async function loadSettings(): Promise<Settings> {
  if (!redisConfigured()) return defaultSettings();
  try {
    return await getSettings();
  } catch {
    return defaultSettings();
  }
}
/** Tolerant of a missing https:// or trailing slash in NEXT_PUBLIC_SITE_URL; falls back instead of crashing the build. */
function normalizeSiteUrl(raw?: string): string {
  let v = (raw || "").trim();
  if (!v) return "http://localhost:3000";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    return new URL(v).origin;
  } catch {
    return "http://localhost:3000";
  }
}
export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
