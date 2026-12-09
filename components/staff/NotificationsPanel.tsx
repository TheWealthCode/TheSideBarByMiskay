"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Spinner } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import { timeAgo } from "@/lib/format";
import type { Notification } from "@/lib/types";

export default function NotificationsPanel() {
  const [data, setData] = useState<{ items: Notification[]; unread: number } | null>(null);
  const load = useCallback(async () => setData(await api("/api/staff/notifications")), []);
  usePolling(load, 10000);
  useEffect(() => { const t = setTimeout(() => api("/api/staff/notifications", { method: "POST", body: {} }).catch(() => undefined), 2500); return () => clearTimeout(t); }, []);
  if (!data) return <div className="flex justify-center py-24"><Spinner /></div>;
  return (
    <div>
      <div className="flex items-center justify-between"><h1 className="font-display text-5xl font-bold uppercase">Notifications</h1><Button variant="ghost" onClick={async () => { await api("/api/staff/notifications", { method: "POST", body: {} }); load(); }}>Mark all read</Button></div>
      <ul className="mt-6 space-y-2">
        {data.items.length === 0 && <li className="text-cream/50">Nothing yet.</li>}
        {data.items.map((n) => (
          <li key={n.id} className="glass rounded-xl p-4">
            <div className="flex justify-between gap-3"><p className="font-semibold">{n.title}</p><span className="text-xs text-cream/50">{timeAgo(n.at)}</span></div>
            {n.body && <p className="text-sm text-cream/70">{n.body}</p>}
            {n.href && <Link className="text-sm text-sage underline" href={n.href}>Open</Link>}
          </li>
        ))}
      </ul>
    </div>
  );
}
