"use client";
import { useCallback, useState } from "react";
import { Badge, Button, Spinner } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import { formatDateTime } from "@/lib/format";
import type { ContactMessage } from "@/lib/types";

export default function MessagesAdmin() {
  const [list, setList] = useState<ContactMessage[] | null>(null);
  const load = useCallback(async () => setList((await api<{ messages: ContactMessage[] }>("/api/admin/messages")).messages), []);
  usePolling(load, 20000);
  if (!list) return <div className="flex justify-center py-24"><Spinner /></div>;
  return (
    <div>
      <h1 className="font-display text-5xl font-bold uppercase">Messages</h1>
      <ul className="mt-6 space-y-3">
        {list.length === 0 && <li className="text-cream/50">No messages.</li>}
        {list.map((m) => (
          <li key={m.id} className="glass rounded-xl p-4">
            <div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{m.name} {!m.read && <Badge tone="info">New</Badge>}</p><span className="text-xs text-cream/50">{formatDateTime(m.createdAt)}</span></div>
            <p className="text-sm text-cream/60">{m.email}{m.phone ? ` · ${m.phone}` : ""}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p>
            <div className="mt-3 flex gap-2">
              <Button variant="ghost" onClick={async () => { await api("/api/admin/messages", { body: { id: m.id, read: !m.read } }); load(); }}>{m.read ? "Mark unread" : "Mark read"}</Button>
              <Button variant="ghost" onClick={async () => { if (confirm("Delete this message?")) { await api(`/api/admin/messages?id=${m.id}`, { method: "DELETE" }); load(); } }}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
