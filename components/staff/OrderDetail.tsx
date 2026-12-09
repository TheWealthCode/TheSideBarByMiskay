"use client";
import { useState } from "react";
import { Badge, Button, Modal, Textarea, useToast } from "@/components/ui/kit";
import { api } from "@/lib/client";
import { formatDateTime, naira } from "@/lib/format";
import { staffToCustomerLink } from "@/lib/whatsapp";
import { hasPerm, useMe } from "./PortalShell";
import { PAYMENT_LABELS, STATUS_LABELS, type Order, type OrderStatus, type Settings } from "@/lib/types";

export type StaffOrder = Order & { allowed: OrderStatus[] };

export const statusTone = (s: OrderStatus) => (s === "pending" ? "warn" : s === "rejected" || s === "cancelled" ? "bad" : s === "completed" ? "good" : "info") as "warn" | "bad" | "good" | "info";

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirm order",
  processing: "Start preparing",
  ready: "Mark ready",
  dispatched: "Out for delivery",
  awaiting_pickup: "Awaiting pickup",
  completed: "Complete",
  cancelled: "Cancel order",
  rejected: "Reject",
};

export default function OrderDetail({ order, settings, onClose, onChange }: { order: StaffOrder | null; settings?: Settings; onClose: () => void; onChange: (o: StaffOrder) => void }) {
  const me = useMe();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  if (!order) return null;
  const o = order;

  async function act(body: unknown, ok: string) {
    setBusy(true);
    try {
      const r = await api<{ order: StaffOrder }>(`/api/staff/orders/${encodeURIComponent(o.id)}`, { body });
      onChange(r.order);
      toast(ok);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed", "bad");
      return false;
    } finally {
      setBusy(false);
    }
  }
  const canPay = hasPerm(me, "payments.manage");
  const hidden = o.customer.phone === "hidden";

  return (
    <Modal open onClose={onClose} title={`Order ${o.id}`} wide>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone(o.status)}>{STATUS_LABELS[o.status]}</Badge>
        <Badge tone={o.payment.status === "paid" ? "good" : o.payment.status === "refund_due" ? "bad" : "warn"}>{PAYMENT_LABELS[o.payment.status]}</Badge>
        <Badge>{o.fulfilment.type === "delivery" ? "Delivery" : "Pickup"}</Badge>
        <span className="text-xs text-cream/50">{formatDateTime(o.createdAt)}</span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-black/20 p-4 text-sm">
          <p className="label">Customer</p>
          <p className="font-semibold">{o.customer.name}</p>
          {!hidden && <p>{o.customer.phone}</p>}
          {o.customer.email && <p className="text-cream/60">{o.customer.email}</p>}
          {o.notes && <p className="mt-2 italic text-amber-100">Order note: “{o.notes}”</p>}
        </div>
        <div className="rounded-xl bg-black/20 p-4 text-sm">
          <p className="label">{o.fulfilment.type === "delivery" ? "Deliver to" : "Pickup"}</p>
          {o.fulfilment.type === "delivery" ? (
            <p>{[o.fulfilment.address, o.fulfilment.area, o.fulfilment.landmark].filter(Boolean).join(", ")}{o.fulfilment.zoneName ? ` (${o.fulfilment.zoneName})` : ""}</p>
          ) : (
            <p>{o.fulfilment.pickupTime ? formatDateTime(new Date(o.fulfilment.pickupTime).getTime()) : o.fulfilment.estimate}</p>
          )}
        </div>
      </div>

      <ul className="mt-4 divide-y divide-white/10 rounded-xl bg-black/20 px-4 text-sm">
        {o.items.map((l, i) => (
          <li key={i} className="flex justify-between gap-4 py-3">
            <div>
              <p className="font-semibold">{l.qty}× {l.name}{l.variantName ? ` — ${l.variantName}` : ""}</p>
              {l.options.map((x) => <p key={x.group + x.choice} className="text-cream/60">{x.group}: {x.choice}</p>)}
              {l.removed.length > 0 && <p className="font-medium text-amber-200">NO {l.removed.join(", ").toUpperCase()}</p>}
              {l.note && <p className="italic text-amber-100">“{l.note}”</p>}
            </div>
            <span>{naira(l.lineTotal)}</span>
          </li>
        ))}
        <li className="flex justify-between py-3 text-base font-semibold"><span>Total</span><span>{naira(o.totals.total)}</span></li>
      </ul>

      <div className="mt-5 flex flex-wrap gap-2">
        {o.allowed.filter((s) => s !== "rejected" && s !== "cancelled").map((s) => (
          <Button key={s} disabled={busy} onClick={() => act({ action: "transition", to: s }, `${STATUS_LABELS[s]}`)}>{ACTION_LABEL[s] ?? STATUS_LABELS[s]}</Button>
        ))}
        {canPay && o.payment.status === "unpaid" && o.status !== "rejected" && o.status !== "cancelled" && (
          <Button variant="ghost" disabled={busy} onClick={() => confirm(`Confirm you've received ${naira(o.totals.total)} on WhatsApp?`) && act({ action: "payment", payment: "paid" }, "Payment marked received")}>Mark payment received</Button>
        )}
        {canPay && o.payment.status === "refund_due" && (
          <Button variant="ghost" disabled={busy} onClick={() => confirm("Confirm the refund has been sent?") && act({ action: "payment", payment: "refunded" }, "Refund recorded")}>Mark refunded</Button>
        )}
        {!hidden && (
          <a className="btn btn-ghost" target="_blank" rel="noopener noreferrer" href={settings ? staffToCustomerLink(o, settings) : `https://wa.me/${o.customer.phone}`}>WhatsApp customer</a>
        )}
      </div>
      {settings?.ordering.requirePaymentBeforeProcessing && o.payment.status === "unpaid" && o.status === "confirmed" && <p className="mt-2 text-xs text-amber-200">Payment must be marked received before preparation starts.</p>}

      {(o.allowed.includes("rejected") || o.allowed.includes("cancelled")) && (
        <div className="mt-5 rounded-xl border border-red-400/20 p-4">
          <label className="label" htmlFor="reason">Reason (sent to the customer)</label>
          <input id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. We've run out of short rib today" />
          <div className="mt-3 flex gap-2">
            {o.allowed.includes("rejected") && <Button variant="danger" disabled={busy} onClick={() => confirm("Reject this order?") && act({ action: "transition", to: "rejected", note: reason || undefined }, "Order rejected")}>Reject</Button>}
            {o.allowed.includes("cancelled") && <Button variant="danger" disabled={busy} onClick={() => confirm("Cancel this order?") && act({ action: "transition", to: "cancelled", note: reason || undefined }, "Order cancelled")}>Cancel</Button>}
          </div>
        </div>
      )}

      <div className="mt-6">
        <p className="label">Internal notes</p>
        {o.staffNotes.map((n, i) => <p key={i} className="text-sm"><span className="text-cream/50">{formatDateTime(n.at)} · {n.by}:</span> {n.text}</p>)}
        <div className="mt-2 flex gap-2">
          <Textarea className="min-h-[44px]" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the team" />
          <Button variant="ghost" disabled={busy || !note.trim()} onClick={async () => (await act({ action: "note", text: note }, "Note added")) && setNote("")}>Add</Button>
        </div>
      </div>

      <details className="mt-5 text-sm text-cream/60">
        <summary className="cursor-pointer">History</summary>
        <ul className="mt-2 space-y-1">{o.history.map((h, i) => <li key={i}>{formatDateTime(h.at)} — {STATUS_LABELS[h.status]} by {h.by}{h.note ? ` (${h.note})` : ""}</li>)}</ul>
      </details>
    </Modal>
  );
}
