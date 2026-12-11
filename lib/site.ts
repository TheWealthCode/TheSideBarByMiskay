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
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
