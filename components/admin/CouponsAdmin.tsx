"use client";
import { useCallback, useState } from "react";
import { Badge, Button, Field, Input, Modal, Select, Spinner, Toggle, useToast } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import { naira } from "@/lib/format";
import type { Coupon } from "@/lib/types";

type C = Coupon & { used: number };
export default function CouponsAdmin() {
  const toast = useToast();
  const [list, setList] = useState<C[] | null>(null);
  const [edit, setEdit] = useState<Partial<C> | null>(null);
  const load = useCallback(async () => { if (!edit) setList((await api<{ coupons: C[] }>("/api/admin/coupons")).coupons); }, [edit]);
  usePolling(load, 20000);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      await api("/api/admin/coupons", { body: { code: edit.code, type: edit.type ?? "percent", value: Number(edit.value), minOrder: Number(edit.minOrder ?? 0), active: edit.active ?? true, usageLimit: edit.usageLimit ?? null, description: edit.description, expiresAt: edit.expiresAt ?? null } });
      setEdit(null); toast("Saved"); setList((await api<{ coupons: C[] }>("/api/admin/coupons")).coupons);
    } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function del(code: string) {
    if (!confirm(`Delete ${code}?`)) return;
    await api(`/api/admin/coupons?code=${encodeURIComponent(code)}`, { method: "DELETE" }); setList((await api<{ coupons: C[] }>("/api/admin/coupons")).coupons);
  }
  if (!list) return <div className="flex justify-center py-24"><Spinner /></div>;
  return (
    <div>
      <div className="flex items-center justify-between"><h1 className="font-display text-5xl font-bold uppercase">Coupons</h1><Button onClick={() => setEdit({ type: "percent", active: true, minOrder: 0 })}>New coupon</Button></div>
      <ul className="mt-6 space-y-2">
        {list.length === 0 && <li className="text-cream/50">No coupons yet.</li>}
        {list.map((c) => (
          <li key={c.code} className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
            <div><p className="font-semibold">{c.code} {c.active ? <Badge tone="good">Active</Badge> : <Badge>Off</Badge>}</p><p className="text-xs text-cream/60">{c.type === "percent" ? `${c.value}% off` : `${naira(c.value)} off`} · min {naira(c.minOrder)} · used {c.used}{c.usageLimit ? `/${c.usageLimit}` : ""}</p></div>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setEdit(c)}>Edit</Button><Button variant="ghost" onClick={() => del(c.code)}>Delete</Button></div>
          </li>
        ))}
      </ul>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Coupon">
        {edit && (
          <form onSubmit={save} className="space-y-3">
            <Field label="Code"><Input value={edit.code ?? ""} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} required /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type"><Select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value as "percent" | "fixed" })}><option value="percent">Percent</option><option value="fixed">Fixed ₦</option></Select></Field>
              <Field label="Value"><Input type="number" min={1} value={edit.value ?? ""} onChange={(e) => setEdit({ ...edit, value: Number(e.target.value) })} required /></Field>
              <Field label="Minimum order (₦)"><Input type="number" min={0} value={edit.minOrder ?? 0} onChange={(e) => setEdit({ ...edit, minOrder: Number(e.target.value) })} /></Field>
              <Field label="Usage limit"><Input type="number" min={1} value={edit.usageLimit ?? ""} onChange={(e) => setEdit({ ...edit, usageLimit: e.target.value ? Number(e.target.value) : null })} /></Field>
            </div>
            <Field label="Description"><Input value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <div className="flex items-center gap-3"><Toggle label="Active" checked={edit.active ?? true} onChange={(v) => setEdit({ ...edit, active: v })} /><span className="text-sm">Active</span></div>
            <Button type="submit" className="w-full">Save</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
