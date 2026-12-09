"use client";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/kit";
import { api } from "@/lib/client";
import { formatDateTime } from "@/lib/format";
import type { AuditEntry } from "@/lib/types";

export default function AuditAdmin() {
  const [list, setList] = useState<AuditEntry[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api<{ entries: AuditEntry[] }>("/api/admin/audit").then((r) => setList(r.entries)).catch((e) => setErr(e.message)); }, []);
  if (err) return <p role="alert" className="text-danger">{err}</p>;
  if (!list) return <div className="flex justify-center py-24"><Spinner /></div>;
  return (
    <div>
      <h1 className="font-display text-5xl font-bold uppercase">Audit log</h1>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wider text-cream/60"><tr><th className="p-3">When</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">Target</th></tr></thead>
          <tbody>{list.map((e) => <tr key={e.id} className="border-t border-white/5"><td className="p-3 whitespace-nowrap">{formatDateTime(e.at)}</td><td className="p-3">{e.actorName} <span className="text-cream/40">({e.realm})</span></td><td className="p-3">{e.action}</td><td className="p-3 text-cream/70">{e.target}{e.meta ? ` ${JSON.stringify(e.meta)}` : ""}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
