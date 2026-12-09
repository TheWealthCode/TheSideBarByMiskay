"use client";
import { useCallback, useState } from "react";
import { api, usePolling } from "@/lib/client";
import type { MenuPayload } from "@/lib/types";

/** Full menu with live availability; refreshes every 20 s so a staff toggle reaches customers quickly. */
export function useMenu(pollMs = 20000) {
  const [data, setData] = useState<MenuPayload | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setData(await api<MenuPayload>("/api/menu"));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the menu.");
    }
  }, []);
  usePolling(load, pollMs);
  return { data, error, reload: load };
}
