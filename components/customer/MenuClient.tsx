"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Spinner } from "@/components/ui/kit";
import { fromPrice } from "@/lib/pricing";
import { naira } from "@/lib/format";
import { useMenu } from "./useMenu";
import type { ProductView } from "@/lib/types";

export function priceLabel(p: ProductView) {
  if (!p.orderable && p.price === 0) return "Price coming soon";
  const from = fromPrice(p);
  return p.variants?.length && p.variants.length > 1 ? `from ${naira(from)}` : naira(from);
}

export default function MenuClient() {
  const { data, error } = useMenu();
  const [group, setGroup] = useState<"all" | "food" | "drinks" | "bar">("all");
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");

  const cats = useMemo(() => (data?.categories ?? []).filter((c) => c.visible && (group === "all" || c.group === group)), [data, group]);
  const shown = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data.products.filter((p) => {
      if (!p.visible) return false;
      const c = data.categories.find((x) => x.id === p.categoryId);
      if (!c || !c.visible) return false;
      if (group !== "all" && c.group !== group) return false;
      if (cat !== "all" && p.categoryId !== cat) return false;
      if (term && !`${p.name} ${p.description}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [data, group, cat, q]);

  return (
    <div className="container-x py-12">
      <h1 className="font-display text-6xl font-bold uppercase">Menu</h1>
      {data && !data.open.isOpen && <p role="status" className="mt-4 rounded-xl border border-amber-300/30 bg-amber-400/10 p-4 text-amber-100">{data.open.message}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Menu section">
        {(["all", "food", "drinks", "bar"] as const).map((g) => (
          <button key={g} role="tab" aria-selected={group === g} onClick={() => { setGroup(g); setCat("all"); }} className={`btn ${group === g ? "btn-primary" : "btn-ghost"}`}>
            {g === "all" ? "Everything" : g === "bar" ? "Bar" : g[0].toUpperCase() + g.slice(1)}
          </button>
        ))}
        <input className="input ml-auto max-w-xs" type="search" placeholder="Search the menu" aria-label="Search the menu" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-2" aria-label="Categories">
        <button onClick={() => setCat("all")} className={`btn shrink-0 ${cat === "all" ? "btn-primary" : "btn-ghost"}`}>All</button>
        {cats.map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)} className={`btn shrink-0 ${cat === c.id ? "btn-primary" : "btn-ghost"}`}>{c.name}</button>
        ))}
      </div>

      {!data && !error && <div className="mt-16 flex justify-center"><Spinner /></div>}
      {error && !data && <p role="alert" className="mt-10 text-danger">{error}</p>}
      {data && shown.length === 0 && <p className="mt-10 text-cream/60">Nothing matches that search.</p>}

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => {
          const off = p.status !== "available";
          const cat = data!.categories.find((c) => c.id === p.categoryId);
          return (
            <li key={p.id}>
              <Link href={`/menu/${p.slug}`} className={`glass block h-full rounded-2xl p-5 transition hover:border-sage/50 ${off ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold leading-snug">{p.name}</h2>
                  <span className="shrink-0 font-semibold text-sage">{priceLabel(p)}</span>
                </div>
                <p className="mt-2 line-clamp-3 text-sm text-cream/65">{p.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {cat && <span className="text-xs text-cream/45">{cat.name}</span>}
                  {off && <Badge tone="bad">{p.status === "out_of_stock" ? "Sold out" : "Unavailable"}</Badge>}
                  {!off && p.stockLeft != null && p.stockLeft <= 5 && <Badge tone="warn">Only {p.stockLeft} left</Badge>}
                  {!off && p.flagged?.length ? <Badge tone="warn">Ask on WhatsApp</Badge> : null}
                  {!p.orderable && <Badge tone="info">Order on WhatsApp</Badge>}
                  {p.ageRestricted && <Badge>18+</Badge>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
