"use client";
import { useCallback, useState } from "react";
import { Badge, Input, Spinner, useToast } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import type { Availability } from "@/lib/types";

interface Inv {
  categories: { id: string; name: string }[];
  products: { id: string; name: string; categoryId: string; manualStatus: Availability; status: Availability; reason?: string; trackStock: boolean; stock: number | null }[];
  ingredients: { id: string; name: string; unit: string; status: Availability; trackQty: boolean; qty: number | null; low: boolean; usedBy: { id: string; name: string; essential: boolean }[] }[];
}
const OPTS: { v: Availability; l: string }[] = [{ v: "available", l: "Available" }, { v: "out_of_stock", l: "Out of stock" }, { v: "unavailable", l: "Unavailable" }];

function StatusPicker({ value, onChange, label }: { value: Availability; onChange: (v: Availability) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex overflow-hidden rounded-full border border-white/15 text-xs">
      {OPTS.map((o) => (
        <button key={o.v} role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)} className={`px-3 py-1.5 transition ${value === o.v ? (o.v === "available" ? "bg-sage text-ink font-semibold" : "bg-danger text-ink font-semibold") : "hover:bg-white/10"}`}>{o.l}</button>
      ))}
    </div>
  );
}

/** Ingredient + product availability. Changes are written to Redis at once and reach the customer menu within ~20 s. */
export default function AvailabilityPanel() {
  const toast = useToast();
  const [inv, setInv] = useState<Inv | null>(null);
  const [tab, setTab] = useState<"ingredients" | "products">("ingredients");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(0);
  const load = useCallback(async () => { if (!editing) setInv(await api<Inv>("/api/staff/availability")); }, [editing]);
  usePolling(load, 8000);

  async function post(body: unknown, ok: string) {
    try {
      await api("/api/staff/availability", { body });
      toast(ok);
      setInv(await api<Inv>("/api/staff/availability"));
    } catch (e) { toast(e instanceof Error ? e.message : "Failed", "bad"); }
  }
  if (!inv) return <div className="flex justify-center py-24"><Spinner /></div>;
  const term = q.trim().toLowerCase();
  const ings = inv.ingredients.filter((i) => !term || i.name.toLowerCase().includes(term));
  const prods = inv.products.filter((p) => !term || p.name.toLowerCase().includes(term));
  return (
    <div>
      <h1 className="font-display text-5xl font-bold uppercase">Availability</h1>
      <p className="mt-2 text-sm text-cream/60">Switching an essential ingredient off automatically hides every dish that needs it from the customer site.</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(["ingredients", "products"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`btn ${tab === t ? "btn-primary" : "btn-ghost"} capitalize`}>{t}</button>)}
        <Input className="ml-auto max-w-xs" type="search" placeholder="Search" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="mt-5 space-y-2">
        {tab === "ingredients" && ings.map((i) => (
          <li key={i.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
            <div className="min-w-0">
              <p className="font-semibold">{i.name} {i.low && <Badge tone="warn">Low</Badge>}</p>
              <p className="truncate text-xs text-cream/50">{i.usedBy.length ? `Used in ${i.usedBy.length} dish${i.usedBy.length > 1 ? "es" : ""}` : "Not linked to a dish"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {i.trackQty && (
                <label className="flex items-center gap-1 text-xs text-cream/60">Qty
                  <Input className="!w-20 !py-1" type="number" min={0} defaultValue={i.qty ?? 0} aria-label={`${i.name} quantity`} onFocus={() => setEditing((n) => n + 1)} onBlur={(e) => { setEditing((n) => Math.max(0, n - 1)); const v = Number(e.target.value); if (v !== i.qty) post({ kind: "ingredient", id: i.id, qty: v }, "Quantity saved"); }} />
                  {i.unit}
                </label>
              )}
              <StatusPicker label={`${i.name} availability`} value={i.status} onChange={(v) => post({ kind: "ingredient", id: i.id, status: v }, `${i.name}: ${v.replace("_", " ")}`)} />
            </div>
          </li>
        ))}
        {tab === "products" && prods.map((p) => (
          <li key={p.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
            <div className="min-w-0">
              <p className="font-semibold">{p.name}</p>
              {p.status !== "available" && p.manualStatus === "available" && <p className="text-xs text-amber-200">Off because: {p.reason}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {p.trackStock && (
                <label className="flex items-center gap-1 text-xs text-cream/60">Stock
                  <Input className="!w-20 !py-1" type="number" min={0} defaultValue={p.stock ?? 0} aria-label={`${p.name} stock`} onFocus={() => setEditing((n) => n + 1)} onBlur={(e) => { setEditing((n) => Math.max(0, n - 1)); const v = Number(e.target.value); if (v !== p.stock) post({ kind: "product", id: p.id, stock: v }, "Stock saved"); }} />
                </label>
              )}
              <StatusPicker label={`${p.name} availability`} value={p.manualStatus} onChange={(v) => post({ kind: "product", id: p.id, status: v }, `${p.name}: ${v.replace("_", " ")}`)} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
