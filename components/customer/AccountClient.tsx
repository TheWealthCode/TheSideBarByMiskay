"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button, Card, Field, Input, Spinner, useToast } from "@/components/ui/kit";
import { api } from "@/lib/client";
import { formatDateTime, naira } from "@/lib/format";
import { STATUS_LABELS, type CustomerOrderView } from "@/lib/types";

interface Acct { name: string; email: string; phone?: string }

export default function AccountClient() {
  const router = useRouter();
  const toast = useToast();
  const [acct, setAcct] = useState<Acct | null | undefined>(undefined);
  const [orders, setOrders] = useState<CustomerOrderView[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");

  useEffect(() => {
    api<{ account: Acct | null }>("/api/auth/customer/me").then((r) => {
      setAcct(r.account);
      if (r.account) {
        setName(r.account.name);
        setPhone(r.account.phone || "");
        api<{ orders: CustomerOrderView[] }>("/api/account/orders").then((o) => setOrders(o.orders)).catch(() => undefined);
      } else router.replace("/login");
    }).catch(() => setAcct(null));
  }, [router]);

  if (acct === undefined) return <div className="container-x flex justify-center py-24"><Spinner /></div>;
  if (!acct) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/account", { method: "PUT", body: { name, phone, ...(next ? { currentPassword: cur, newPassword: next } : {}) } });
      setCur(""); setNext("");
      toast("Saved");
    } catch (x) { toast(x instanceof Error ? x.message : "Couldn't save.", "bad"); }
  }
  async function logout() {
    await api("/api/auth/customer/logout", { method: "POST", body: {} });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="container-x max-w-3xl py-12">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-6xl font-bold uppercase">Account</h1>
        <Button variant="ghost" onClick={logout}>Sign out</Button>
      </div>
      <Card className="mt-8">
        <h2 className="font-display text-2xl font-semibold uppercase">Details</h2>
        <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label="Phone / WhatsApp"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label="Email"><Input value={acct.email} disabled /></Field>
          <div />
          <Field label="Current password (to change it)"><Input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
          <Field label="New password"><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} /></Field>
          <div className="sm:col-span-2"><Button type="submit">Save changes</Button></div>
        </form>
      </Card>
      <h2 className="mt-10 font-display text-3xl font-semibold uppercase">Your orders</h2>
      {orders.length === 0 ? <p className="mt-3 text-cream/60">No orders yet.</p> : (
        <ul className="mt-4 space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/order/${o.id}`} className="glass flex items-center justify-between gap-3 rounded-2xl p-4 hover:border-sage/50">
                <div><p className="font-semibold">{o.id}</p><p className="text-sm text-cream/60">{formatDateTime(o.createdAt)} · {o.items.reduce((s, i) => s + i.qty, 0)} items</p></div>
                <div className="text-right"><p className="font-semibold">{naira(o.totals.total)}</p><Badge>{STATUS_LABELS[o.status]}</Badge></div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
