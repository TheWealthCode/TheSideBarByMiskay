"use client";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Input, Select, Spinner } from "@/components/ui/kit";
import { api } from "@/lib/client";
import { formatDateTime, naira } from "@/lib/format";
import OrderDetail, { statusTone, type StaffOrder } from "./OrderDetail";
import { ORDER_STATUSES, STATUS_LABELS, type Settings } from "@/lib/types";

/** Search / filter all orders (staff history and admin orders screen). */
export default function OrderHistory({ title = "Order history" }: { title?: string }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [orders, setOrders] = useState<StaffOrder[] | null>(null);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>();

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (status) p.set("status", status);
    if (from) p.set("from", from);
    if (to) p.set("to", new Date(new Date(to).getTime() + 86400000 - 1).toISOString());
    p.set("limit", "200");
    try {
      setOrders((await api<{ orders: StaffOrder[] }>(`/api/staff/orders?${p}`)).orders);
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load");
    }
  }, [q, status, from, to]);
  useEffect(() => { load(); api<{ settings: Settings }>("/api/menu").then((r) => setSettings(r.settings)).catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function csv() {
    if (!orders) return;
    const rows = [["Order", "Date", "Customer", "Type", "Status", "Payment", "Total"], ...orders.map((o) => [o.id, new Date(o.createdAt).toISOString(), o.customer.name, o.fulfilment.type, o.status, o.payment.status, String(o.totals.total)])];
    const blob = new Blob([rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "orders.csv";
    a.click();
  }

  return (
    <div>
      <h1 className="font-display text-5xl font-bold uppercase">{title}</h1>
      <form className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); load(); }}>
        <Input placeholder="Order no., name or phone" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </Select>
        <Input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} />
        <div className="flex gap-2"><Button type="submit">Search</Button><Button type="button" variant="ghost" onClick={csv}>CSV</Button></div>
      </form>
      {err && <p role="alert" className="mt-4 text-danger">{err}</p>}
      {!orders ? <div className="mt-10 flex justify-center"><Spinner /></div> : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-wider text-cream/60"><tr><th className="p-3">Order</th><th className="p-3">Placed</th><th className="p-3">Customer</th><th className="p-3">Type</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th></tr></thead>
            <tbody>
              {orders.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-cream/50">No orders found.</td></tr>}
              {orders.map((o) => (
                <tr key={o.id} className="cursor-pointer border-t border-white/5 hover:bg-white/5" onClick={() => setSel(o.id)}>
                  <td className="p-3 font-semibold">{o.id}</td><td className="p-3">{formatDateTime(o.createdAt)}</td><td className="p-3">{o.customer.name}</td><td className="p-3 capitalize">{o.fulfilment.type}</td>
                  <td className="p-3"><Badge tone={statusTone(o.status)}>{STATUS_LABELS[o.status]}</Badge></td><td className="p-3 text-right">{naira(o.totals.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <OrderDetail order={orders?.find((o) => o.id === sel) ?? null} settings={settings} onClose={() => setSel(null)} onChange={(o) => { setOrders((c) => c && c.map((x) => (x.id === o.id ? o : x))); }} />
    </div>
  );
}
