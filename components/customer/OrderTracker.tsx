"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, Spinner, useToast } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import { formatDateTime, naira } from "@/lib/format";
import { buildOrderMessage, waLink } from "@/lib/whatsapp";
import { PAYMENT_LABELS, STATUS_LABELS, type CustomerOrderView, type Order, type OrderStatus, type Settings } from "@/lib/types";
import { useMenu } from "./useMenu";

const STEPS_DELIVERY: OrderStatus[] = ["pending", "confirmed", "processing", "ready", "dispatched", "completed"];
const STEPS_PICKUP: OrderStatus[] = ["pending", "confirmed", "processing", "ready", "awaiting_pickup", "completed"];

export default function OrderTracker({ id }: { id: string }) {
  const toast = useToast();
  const { data: menu } = useMenu(120000);
  const [order, setOrder] = useState<CustomerOrderView | null>(null);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    let p = q.get("phone") || "";
    if (!p) {
      try {
        const l = JSON.parse(localStorage.getItem("sb_last_order") || "null");
        if (l?.id === id) p = l.phone;
      } catch { /* ignore */ }
    }
    setPhone(p);
    setIsNew(q.get("new") === "1");
  }, [id]);

  const load = useCallback(async () => {
    try {
      const r = await api<{ order: CustomerOrderView }>(`/api/orders/${encodeURIComponent(id)}${phone ? `?phone=${encodeURIComponent(phone)}` : ""}`);
      setOrder(r.order);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your order.");
    }
  }, [id, phone]);
  const finished = !!order && ["completed", "rejected", "cancelled"].includes(order.status);
  usePolling(load, 8000, !finished);

  async function cancel() {
    if (!confirm("Cancel this order?")) return;
    setBusy(true);
    try {
      const r = await api<{ order: CustomerOrderView }>(`/api/orders/${encodeURIComponent(id)}${phone ? `?phone=${encodeURIComponent(phone)}` : ""}`, { body: { action: "cancel" } });
      setOrder(r.order);
      toast("Order cancelled");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't cancel.", "bad");
    }
    setBusy(false);
  }

  if (!order) {
    return (
      <div className="container-x max-w-xl py-24 text-center">
        {error ? (
          <>
            <p role="alert" className="text-danger">{error}</p>
            <Link href="/track" className="btn btn-primary mt-6">Try again</Link>
          </>
        ) : <Spinner />}
      </div>
    );
  }

  const settings: Settings | undefined = menu?.settings;
  const steps = order.fulfilment.type === "delivery" ? STEPS_DELIVERY : STEPS_PICKUP;
  const idx = steps.indexOf(order.status);
  const dead = order.status === "rejected" || order.status === "cancelled";
  const payLink = settings ? waLink(order.whatsappNumber, buildOrderMessage(order as unknown as Order, settings)) : waLink(order.whatsappNumber, `Hello, I just placed order ${order.id} (${naira(order.totals.total)}). Please send the payment details.`);
  const needsPay = order.payment.status === "unpaid" && !dead;

  return (
    <div className="container-x max-w-3xl py-12">
      {isNew && (
        <div role="status" className="mb-6 rounded-2xl border border-sage/40 bg-sage/10 p-5">
          <p className="font-semibold text-sage">Order received — thank you!</p>
          <p className="mt-1 text-sm text-cream/80">One last step: tap “Pay on WhatsApp” below so we can send the payment details and start your order.</p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-5xl font-bold uppercase">Order {order.id}</h1>
        <Badge tone={dead ? "bad" : order.status === "completed" ? "good" : "info"}>{STATUS_LABELS[order.status]}</Badge>
      </div>
      <p className="mt-1 text-sm text-cream/60">Placed {formatDateTime(order.createdAt)} · {order.fulfilment.type === "delivery" ? "Delivery" : "Pickup"} · {order.fulfilment.estimate}</p>

      {!dead && (
        <ol className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Order progress">
          {steps.map((s, i) => (
            <li key={s} aria-current={i === idx ? "step" : undefined} className={`rounded-xl border p-3 text-center text-xs ${i < idx ? "border-sage/40 bg-sage/10 text-sage" : i === idx ? "border-sage bg-sage text-ink font-semibold" : "border-white/10 text-cream/50"}`}>
              {STATUS_LABELS[s]}
            </li>
          ))}
        </ol>
      )}
      {order.status === "rejected" && <p className="mt-6 rounded-xl bg-red-500/10 p-4 text-red-200">Sorry, we couldn&apos;t take this order{order.rejectionReason ? `: ${order.rejectionReason}` : "."} {order.payment.status === "refund_due" ? "Your payment will be refunded." : ""}</p>}
      {order.status === "cancelled" && <p className="mt-6 rounded-xl bg-red-500/10 p-4 text-red-200">This order was cancelled. {order.payment.status === "refund_due" ? "Your payment will be refunded." : ""}</p>}

      <Card className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label">Payment</p>
            <p className="font-semibold">{PAYMENT_LABELS[order.payment.status]}</p>
          </div>
          {needsPay && <a className="btn btn-primary" href={payLink} target="_blank" rel="noopener noreferrer">Pay on WhatsApp · {naira(order.totals.total)}</a>}
        </div>
        {needsPay && <p className="mt-2 text-sm text-cream/60">We&apos;ll mark it paid as soon as we confirm your transfer — this page updates by itself.</p>}
      </Card>

      <Card className="mt-4">
        <h2 className="font-display text-2xl font-semibold uppercase">Items</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {order.items.map((l, i) => (
            <li key={i} className="flex justify-between gap-4">
              <div>
                <p>{l.qty}× {l.name}{l.variantName ? ` — ${l.variantName}` : ""}</p>
                {l.options.map((o) => <p key={o.group + o.choice} className="text-cream/55">{o.group}: {o.choice}</p>)}
                {l.removed.length > 0 && <p className="text-cream/55">No {l.removed.join(", ")}</p>}
                {l.note && <p className="italic text-cream/55">“{l.note}”</p>}
              </div>
              <span>{naira(l.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-white/10 pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{naira(order.totals.subtotal)}</dd></div>
          {order.totals.deliveryFee > 0 && <div className="flex justify-between"><dt>Delivery</dt><dd>{naira(order.totals.deliveryFee)}</dd></div>}
          {order.totals.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{naira(order.totals.discount)}</dd></div>}
          <div className="flex justify-between pt-1 text-lg font-semibold"><dt>Total</dt><dd>{naira(order.totals.total)}</dd></div>
        </dl>
      </Card>

      {order.fulfilment.type === "delivery" && <Card className="mt-4"><p className="label">Delivering to</p><p>{[order.fulfilment.address, order.fulfilment.area, order.fulfilment.landmark].filter(Boolean).join(", ")}</p></Card>}

      <div className="mt-6 flex flex-wrap gap-3">
        <a className="btn btn-ghost" href={waLink(order.whatsappNumber, `Hello, a question about order ${order.id}.`)} target="_blank" rel="noopener noreferrer">Message us</a>
        {order.status === "pending" && order.payment.status === "unpaid" && <Button variant="danger" disabled={busy} onClick={cancel}>Cancel order</Button>}
        <Link href="/menu" className="btn btn-ghost">Order again</Link>
      </div>
    </div>
  );
}
