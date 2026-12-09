"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Card, Spinner } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import { naira } from "@/lib/format";

interface Stats {
  today: { orders: number; revenue: number };
  last30: { orders: number; revenue: number; avgOrder: number };
  active: number; pendingConfirmation: number; awaitingPayment: number; refundsDue: number;
  split: { delivery: number; pickup: number };
  series: { date: string; orders: number; revenue: number }[];
  topItems: { name: string; qty: number; revenue: number }[];
  lowStock: { id: string; name: string; qty: number | null; unit: string }[];
  unavailable: { ingredients: number; products: number };
  unreadMessages: number; customers: number;
}

function Stat({ label, value, href, tone }: { label: string; value: string | number; href?: string; tone?: boolean }) {
  const inner = (<Card className={tone ? "border-amber-300/40" : ""}><p className="label">{label}</p><p className="font-display text-4xl font-semibold">{value}</p></Card>);
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export default function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => { try { setS(await api<Stats>("/api/admin/stats")); setErr(""); } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } }, []);
  usePolling(load, 15000);
  if (!s) return <div className="flex justify-center py-24">{err ? <p role="alert" className="text-danger">{err}</p> : <Spinner />}</div>;
  const max = Math.max(1, ...s.series.map((d) => d.orders));
  return (
    <div>
      <h1 className="font-display text-5xl font-bold uppercase">Dashboard</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Orders today" value={s.today.orders} />
        <Stat label="Paid revenue today" value={naira(s.today.revenue)} />
        <Stat label="Active orders" value={s.active} href="/admin/orders" />
        <Stat label="Awaiting confirmation" value={s.pendingConfirmation} href="/admin/orders" tone={s.pendingConfirmation > 0} />
        <Stat label="Awaiting payment" value={s.awaitingPayment} tone={s.awaitingPayment > 0} />
        <Stat label="Refunds due" value={s.refundsDue} tone={s.refundsDue > 0} />
        <Stat label="30-day paid revenue" value={naira(s.last30.revenue)} />
        <Stat label="Average order" value={naira(s.last30.avgOrder)} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="font-display text-2xl font-semibold uppercase">Orders · last 14 days</h2>
          <div className="mt-4 flex h-40 items-end gap-1.5" role="img" aria-label={`Orders per day: ${s.series.map((d) => `${d.date} ${d.orders}`).join(", ")}`}>
            {s.series.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${d.orders} orders, ${naira(d.revenue)}`}>
                <div className="w-full rounded-t bg-sage" style={{ height: `${(d.orders / max) * 100}%`, minHeight: d.orders ? 4 : 1 }} />
                <span className="text-[10px] text-cream/50">{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-cream/60">Delivery {s.split.delivery} · Pickup {s.split.pickup} (30 days)</p>
        </Card>
        <Card>
          <h2 className="font-display text-2xl font-semibold uppercase">Top items</h2>
          <ol className="mt-3 space-y-2 text-sm">{s.topItems.length === 0 && <li className="text-cream/50">No orders yet.</li>}{s.topItems.map((i) => <li key={i.name} className="flex justify-between gap-2"><span>{i.name}</span><span className="text-cream/60">{i.qty}</span></li>)}</ol>
        </Card>
        <Card>
          <h2 className="font-display text-2xl font-semibold uppercase">Stock alerts</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {s.lowStock.map((i) => <li key={i.id} className="text-amber-200">Low: {i.name} ({i.qty} {i.unit})</li>)}
            <li className="text-cream/70">{s.unavailable.ingredients} ingredients and {s.unavailable.products} products currently off</li>
          </ul>
          <Link href="/admin/availability" className="mt-3 inline-block text-sm text-sage underline">Manage availability</Link>
        </Card>
        <Card><p className="label">Customers</p><p className="font-display text-4xl font-semibold">{s.customers}</p><Link href="/admin/messages" className="mt-2 inline-block text-sm text-sage underline">{s.unreadMessages} unread messages</Link></Card>
      </div>
    </div>
  );
}
