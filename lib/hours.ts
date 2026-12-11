import { DAY_NAMES, lagosParts } from "./format";
import type { Settings } from "./types";

function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((x) => parseInt(x, 10));
  return (h || 0) * 60 + (m || 0);
}

/** Is the venue open at `ts`? Overnight ranges (close < open) are supported. */
export function isOpenAt(settings: Settings, ts: number): boolean {
  const p = lagosParts(ts);
  const nowMin = p.hour * 60 + p.minute;
  const today = settings.hours.days.find((d) => d.day === p.weekday);
  const yesterday = settings.hours.days.find((d) => d.day === (p.weekday + 6) % 7);
  if (today && !today.closed) {
    const o = toMin(today.open);
    const c = toMin(today.close);
    if (c > o && nowMin >= o && nowMin < c) return true;
    if (c <= o && nowMin >= o) return true;
  }
  if (yesterday && !yesterday.closed) {
    const o = toMin(yesterday.open);
    const c = toMin(yesterday.close);
    if (c <= o && nowMin < c) return true;
  }
  return false;
}

export function openStatus(settings: Settings, ts = Date.now()): { isOpen: boolean; message: string } {
  if (!settings.ordering.accepting) {
    return { isOpen: false, message: settings.ordering.closedMessage };
  }
  if (settings.hours.verified && settings.hours.enforce && !isOpenAt(settings, ts)) {
    return { isOpen: false, message: settings.ordering.closedMessage };
  }
  return { isOpen: true, message: "" };
}

export function describeHours(settings: Settings): string[] {
  if (!settings.hours.verified) return [];
  return settings.hours.days.map((d) => `${DAY_NAMES[d.day]}: ${d.closed ? "Closed" : `${d.open} – ${d.close}`}`);
}
