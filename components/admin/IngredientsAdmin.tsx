"use client";
import { useCallback, useState } from "react";
import { Badge, Button, Field, Input, Modal, Spinner, Toggle, useToast } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import type { Availability } from "@/lib/types";

interface Row { id: string; name: string; description?: string; unit: string; trackQty: boolean; minThreshold?: number | null; status: Availability; qty: number | null; low: boolean; usedBy: { id: string; name: string }[] }

export default function IngredientsAdmin() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [edit, setEdit] = useState<Partial<Row> | null>(null);
  const load = useCallback(async () => { if (!edit) setRows((await api<{ ingredients: Row[] }>("/api/admin/ingredients")).ingredients); }, [edit]);
  usePolling(load, 15000);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      await api("/api/admin/ingredients", { body: { id: edit.id, name: edit.name, description: edit.description, unit: edit.unit || "portion", trackQty: !!edit.trackQty, minThreshold: edit.trackQty ? edit.minThreshold ?? null : null, qty: edit.trackQty ? edit.qty ?? 0 : undefined } });
      setEdit(null); toast("Saved");
      setRows((await api<{ ingredients: Row[] }>("/api/admin/ingredients")).ingredients);
    } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function del(r: Row) {
    if (!confirm(`Delete ${r.name}?${r.usedBy.length ? ` It is used by ${r.usedBy.length} dish(es).` : ""}`)) return;
    try { await api(`/api/admin/ingredients?id=${encodeURIComponent(r.id)}`, { method: "DELETE" }); toast("Deleted"); setRows((await api<{ ingredients: Row[] }>("/api/admin/ingredients")).ingredients); }
    catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  if (!rows) return <div className="flex justify-center py-24"><Spinner /></div>;
  return (
    <div>
      <div className="flex items-center justify-between"><h1 className="font-display text-5xl font-bold uppercase">Ingredients</h1><Button onClick={() => setEdit({ unit: "portion", trackQty: false })}>Add ingredient</Button></div>
      <p className="mt-2 text-sm text-cream/60">Link ingredients to dishes in the Menu editor. Staff switch them on and off from the Availability screen.</p>
      <ul className="mt-6 grid gap-2 md:grid-cols-2">
        {rows.map((r) => (
          <li key={r.id} className="glass flex items-center justify-between gap-3 rounded-xl p-3">
            <div className="min-w-0"><p className="font-semibold">{r.name} {r.status !== "available" && <Badge tone="bad">{r.status.replace("_", " ")}</Badge>} {r.low && <Badge tone="warn">Low</Badge>}</p><p className="text-xs text-cream/50">{r.usedBy.length} dishes{r.trackQty ? ` · ${r.qty} ${r.unit}` : ""}</p></div>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setEdit(r)}>Edit</Button><Button variant="ghost" onClick={() => del(r)}>Delete</Button></div>
          </li>
        ))}
      </ul>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit ingredient" : "New ingredient"}>
        {edit && (
          <form onSubmit={save} className="space-y-3">
            <Field label="Name"><Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required /></Field>
            <Field label="Unit"><Input value={edit.unit ?? ""} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></Field>
            <div className="flex items-center gap-3"><Toggle label="Count quantity" checked={!!edit.trackQty} onChange={(v) => setEdit({ ...edit, trackQty: v })} /><span className="text-sm">Count quantity in stock</span></div>
            {edit.trackQty && (<div className="grid grid-cols-2 gap-3"><Field label="Quantity now"><Input type="number" min={0} value={edit.qty ?? 0} onChange={(e) => setEdit({ ...edit, qty: Number(e.target.value) })} /></Field><Field label="Low-stock alert at"><Input type="number" min={0} value={edit.minThreshold ?? ""} onChange={(e) => setEdit({ ...edit, minThreshold: e.target.value === "" ? null : Number(e.target.value) })} /></Field></div>)}
            <Button type="submit" className="w-full">Save</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
