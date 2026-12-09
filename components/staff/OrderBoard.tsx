"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Spinner } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import { naira, timeAgo } from "@/lib/format";
import OrderDetail, { statusTone, type StaffOrder } from "./OrderDetail";
import { PAYMENT_LABELS, STATUS_LABELS, type OrderStatus, type Settings } from "@/lib/types";

const COLUMNS: { title: string; statuses: OrderStatus[] }[] = [
  { title: "New", statuses: ["pending"] },
  { title: "Confirmed", statuses: ["confirmed"] },
  { title: "Preparing", statuses: ["processing"] },
  { title: "Ready", statuses: ["ready"] },
  { title: "Out / awaiting pickup", statuses: ["dispatched", "awaiting_pickup"] },
];

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    for (const [i, f] of [880, 1175].entries()) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.2 + 0.25);
      o.start(ctx.currentTime + i * 0.2);
      o.stop(ctx.currentTime + i * 0.2 + 0.25);
    }
  } catch { /* audio blocked until a tap */ }
}

/** Live board: polls every 4 s, flashes + beeps when a new order arrives. */
export default function OrderBoard() {
  const [orders, setOrders] = useState<StaffOrder[] | null>(null);
  const [error, setError] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [settings, setSettings] = useState<Settings | undefined>();
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    api<{ settings: Settings }>("/api/menu").then((r) => setSettings(r.settings)).catch(() => undefined);
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api<{ orders: StaffOrder[] }>("/api/staff/orders?active=1");
      setOrders(r.orders);
      setError("");
      const ids = new Set(r.orders.map((o) => o.id));
      if (seen.current) {
        const added = r.orders.filter((o) => !seen.current!.has(o.id) && o.status === "pending").map((o) => o.id);
        if (added.length) {
          setFresh((f) => new Set([...f, ...added]));
          if (sound) beep();
          setTimeout(() => setFresh((f) => { const n = new Set(f); added.forEach((a) => n.delete(a)); return n; }), 15000);
        }
      }
      seen.current = ids;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection problem");
    }
  }, [sound]);
  usePolling(load, 4000);

  const selected = orders?.find((o) => o.id === sel) ?? null;
  const update = (o: StaffOrder) => { setOrders((cur) => (cur ? cur.map((x) => (x.id === o.id ? o : x)) : cur)); load(); };

  if (!orders) return <div className="flex justify-center py-24">{error ? <p role="alert" className="text-danger">{error}</p> : <Spinner />}</div>;
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-5xl font-bold uppercase">Live orders</h1>
        <div className="flex items-center gap-3 text-sm">
          {error ? <Badge tone="bad">Offline — retrying</Badge> : <Badge tone="good">Live</Badge>}
          <button className="btn btn-ghost" onClick={() => { setSound((s) => !s); if (!sound) beep(); }} aria-pressed={sound}>{sound ? "🔔 Sound on" : "🔕 Sound off"}</button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => col.statuses.includes(o.status));
          return (
            <section key={col.title} aria-label={col.title} className="rounded-2xl bg-white/[0.03] p-3">
              <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold uppercase tracking-wider text-cream/70">{col.title}<span className="rounded-full bg-white/10 px-2">{list.length}</span></h2>
              <ul className="space-y-3">
                {list.length === 0 && <li className="px-1 text-sm text-cream/40">Nothing here</li>}
                {list.map((o) => (
                  <li key={o.id}>
                    <button onClick={() => setSel(o.id)} className={`glass w-full rounded-xl p-3 text-left transition hover:border-sage/60 ${fresh.has(o.id) ? "animate-pulse border-sage" : ""}`}>
                      <div className="flex justify-between"><span className="font-semibold">{o.id}</span><span className="text-xs text-cream/50">{timeAgo(o.createdAt)}</span></div>
                      <p className="text-sm">{o.customer.name} · {o.fulfilment.type}</p>
                      <p className="text-sm text-cream/60">{o.items.reduce((s, i) => s + i.qty, 0)} items · {naira(o.totals.total)}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={statusTone(o.status)}>{STATUS_LABELS[o.status]}</Badge>
                        <Badge tone={o.payment.status === "paid" ? "good" : "warn"}>{o.payment.status === "paid" ? "Paid" : PAYMENT_LABELS[o.payment.status].split(" (")[0]}</Badge>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <OrderDetail order={selected} settings={settings} onClose={() => setSel(null)} onChange={update} />
    </div>
  );
}
