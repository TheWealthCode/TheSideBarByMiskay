"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Card, Field, Input, Select, Textarea, useToast } from "@/components/ui/kit";
import { api, ApiClientError } from "@/lib/client";
import { useCart } from "@/lib/cart";
import { isValidPhone, naira } from "@/lib/format";
import { useMenu } from "./useMenu";
import type { CheckoutInput, CustomerOrderView } from "@/lib/types";

const KEY = "sb_idem_v1";
function newKey() {
  const c = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `sb-${c}`;
}

/** A datetime-local value (browser local time) for "now + minutes". */
function localInput(minsAhead: number) {
  const d = new Date(Date.now() + minsAhead * 60000);
  d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CheckoutClient() {
  const cart = useCart();
  const { data } = useMenu(20000);
  const toast = useToast();
  const router = useRouter();
  const settings = data?.settings;

  const [type, setType] = useState<"delivery" | "pickup">("pickup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [when, setWhen] = useState<"asap" | "later">("asap");
  const [pickupAt, setPickupAt] = useState("");
  const [notes, setNotes] = useState("");
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const idem = useRef("");

  useEffect(() => {
    try {
      idem.current = sessionStorage.getItem(KEY) || "";
      if (!idem.current) {
        idem.current = newKey();
        sessionStorage.setItem(KEY, idem.current);
      }
    } catch {
      idem.current = newKey();
    }
    // pre-fill from the signed-in account
    api<{ account: { name: string; phone?: string; email: string } | null }>("/api/auth/customer/me")
      .then((r) => {
        if (r.account) {
          setName((v) => v || r.account!.name);
          setPhone((v) => v || r.account!.phone || "");
          setEmail((v) => v || r.account!.email);
        }
      })
      .catch(() => undefined);
  }, []);

  // default to whichever method is enabled
  useEffect(() => {
    if (!settings) return;
    const f = settings.fulfilment;
    if (type === "pickup" && !f.pickup.enabled && f.delivery.enabled) setType("delivery");
    if (type === "delivery" && !f.delivery.enabled && f.pickup.enabled) setType("pickup");
  }, [settings, type]);

  const zone = settings?.fulfilment.delivery.zones.find((z) => z.id === zoneId);
  const totals = useMemo(() => {
    const sub = cart.subtotal;
    let fee = 0;
    if (settings && type === "delivery") {
      const d = settings.fulfilment.delivery;
      fee = zone ? zone.fee : d.fee;
      if (d.freeAbove != null && sub >= d.freeAbove) fee = 0;
    }
    const disc = coupon ? Math.min(coupon.discount, sub) : 0;
    return { sub, fee, disc, total: sub + fee - disc };
  }, [cart.subtotal, settings, type, zone, coupon]);

  if (!cart.ready || !settings) return <div className="container-x py-24" />;
  if (cart.items.length === 0) {
    return (
      <div className="container-x py-24 text-center">
        <h1 className="font-display text-5xl font-bold uppercase">Your cart is empty</h1>
        <Link href="/menu" className="btn btn-primary mt-6">Browse the menu</Link>
      </div>
    );
  }
  const f = settings.fulfilment;
  const bothOff = !f.delivery.enabled && !f.pickup.enabled;

  async function applyCoupon() {
    setErr("");
    try {
      const r = await api<{ code: string; discount: number; description: string }>("/api/coupon", { body: { code, subtotal: cart.subtotal } });
      setCoupon({ code: r.code, discount: r.discount });
      toast(`Coupon applied: −${naira(r.discount)}`);
    } catch (e) {
      setCoupon(null);
      setErr(e instanceof Error ? e.message : "Coupon not valid.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (name.trim().length < 2) return setErr("Please enter your name.");
    if (!isValidPhone(phone)) return setErr("Please enter a valid phone number (the one on WhatsApp is best).");
    if (type === "delivery") {
      if (address.trim().length < 5) return setErr("Please enter your delivery address.");
      if (f.delivery.zones.length && !zoneId) return setErr("Please choose your delivery area.");
    }
    if (type === "pickup" && when === "later" && !pickupAt) return setErr("Please choose a pickup time.");
    const input: CheckoutInput = {
      idempotencyKey: idem.current,
      customer: { name: name.trim(), phone: phone.trim(), email: email.trim() || undefined },
      fulfilment:
        type === "delivery"
          ? { type, address: address.trim(), area: area.trim() || undefined, landmark: landmark.trim() || undefined, zoneId: zoneId || undefined }
          : { type, pickupTime: when === "later" && pickupAt ? new Date(pickupAt).toISOString() : null },
      items: cart.selections(),
      notes: notes.trim() || undefined,
      couponCode: coupon?.code,
    };
    setBusy(true);
    try {
      const r = await api<{ order: CustomerOrderView }>("/api/orders", { body: input });
      try {
        sessionStorage.removeItem(KEY);
        localStorage.setItem("sb_last_order", JSON.stringify({ id: r.order.id, phone: input.customer.phone }));
      } catch {
        /* ignore */
      }
      cart.clear();
      router.push(`/order/${r.order.id}?phone=${encodeURIComponent(input.customer.phone)}&new=1`);
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 429) setErr("Too many attempts — please wait a few minutes.");
      else setErr(e instanceof Error ? e.message : "We couldn't place your order. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="container-x py-12">
      <h1 className="font-display text-6xl font-bold uppercase">Checkout</h1>
      {!data.open.isOpen && <p role="alert" className="mt-4 rounded-xl border border-amber-300/30 bg-amber-400/10 p-4 text-amber-100">{data.open.message}</p>}
      {bothOff && <p role="alert" className="mt-4 text-danger">Online ordering is paused. Please message us on WhatsApp.</p>}
      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1.3fr_1fr]" noValidate>
        <div className="space-y-6">
          <Card>
            <h2 className="font-display text-2xl font-semibold uppercase">How would you like it?</h2>
            <div className="mt-3 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Delivery or pickup">
              {(["pickup", "delivery"] as const).map((t) => {
                const on = f[t].enabled;
                return (
                  <button key={t} type="button" role="radio" aria-checked={type === t} disabled={!on} onClick={() => setType(t)} className={`rounded-2xl border p-4 text-left transition disabled:opacity-40 ${type === t ? "border-sage bg-sage/10" : "border-white/15 hover:bg-white/5"}`}>
                    <span className="block text-lg font-semibold capitalize">{t}</span>
                    <span className="text-sm text-cream/60">{!on ? "Not available right now" : t === "pickup" ? `Ready in ~${f.pickup.prepMinutes} min` : f.delivery.estimate || "We deliver to you"}</span>
                  </button>
                );
              })}
            </div>
            {type === "pickup" && (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-cream/70">Collect from {settings.location.address}. {f.pickup.instructions}</p>
                {f.pickup.scheduling && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={`btn ${when === "asap" ? "btn-primary" : "btn-ghost"}`} onClick={() => setWhen("asap")}>As soon as possible</button>
                    <button type="button" className={`btn ${when === "later" ? "btn-primary" : "btn-ghost"}`} onClick={() => { setWhen("later"); if (!pickupAt) setPickupAt(localInput(f.pickup.prepMinutes + 15)); }}>Choose a time</button>
                  </div>
                )}
                {when === "later" && f.pickup.scheduling && (
                  <Field label="Pickup time">
                    <Input type="datetime-local" min={localInput(f.pickup.prepMinutes)} step={f.pickup.slotMinutes * 60} value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} />
                  </Field>
                )}
              </div>
            )}
            {type === "delivery" && (
              <div className="mt-4 grid gap-3">
                {f.delivery.zones.length > 0 && (
                  <Field label="Delivery area">
                    <Select value={zoneId} onChange={(e) => setZoneId(e.target.value)} required>
                      <option value="">Choose your area…</option>
                      {f.delivery.zones.map((z) => <option key={z.id} value={z.id}>{z.name} — {naira(z.fee)}</option>)}
                    </Select>
                  </Field>
                )}
                <Field label="Delivery address"><Input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="House number, street" required /></Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Area / estate"><Input value={area} onChange={(e) => setArea(e.target.value)} /></Field>
                  <Field label="Landmark"><Input value={landmark} onChange={(e) => setLandmark(e.target.value)} /></Field>
                </div>
                {f.delivery.feeNote && <p className="text-sm text-cream/60">{f.delivery.feeNote}</p>}
                {f.delivery.minOrder > 0 && <p className="text-sm text-cream/60">Minimum order for delivery: {naira(f.delivery.minOrder)}</p>}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="font-display text-2xl font-semibold uppercase">Your details</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></Field>
              <Field label="Phone / WhatsApp" hint="We confirm and take payment here"><Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="0803 000 0000" required /></Field>
              <div className="sm:col-span-2"><Field label="Email (optional)"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field></div>
              <div className="sm:col-span-2"><Field label="Order note (optional)"><Textarea value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} /></Field></div>
            </div>
          </Card>

          <Card>
            <h2 className="font-display text-2xl font-semibold uppercase">Payment</h2>
            <p className="mt-2 text-sm text-cream/75">{settings.payments.instructions}</p>
            <p className="mt-2 text-sm text-cream/60">After you send the order, tap <b>Pay on WhatsApp</b> — your order summary and total are pre-filled, and we reply with the payment details.</p>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <h2 className="font-display text-2xl font-semibold uppercase">Summary</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {cart.items.map((i) => (
                <li key={i.key} className="flex justify-between gap-3"><span>{i.qty}× {i.name}{i.variantName ? ` (${i.variantName})` : ""}</span><span>{naira(i.unitPrice * i.qty)}</span></li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <Input aria-label="Coupon code" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <Button type="button" variant="ghost" onClick={applyCoupon} disabled={!code.trim()}>Apply</Button>
            </div>
            {coupon && <p className="mt-2"><Badge tone="good">{coupon.code} applied</Badge></p>}
            <dl className="mt-4 space-y-1 border-t border-white/10 pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{naira(totals.sub)}</dd></div>
              {type === "delivery" && <div className="flex justify-between"><dt>Delivery</dt><dd>{totals.fee ? naira(totals.fee) : f.delivery.feeNote || "To be confirmed"}</dd></div>}
              {totals.disc > 0 && <div className="flex justify-between text-sage"><dt>Discount</dt><dd>−{naira(totals.disc)}</dd></div>}
              <div className="flex justify-between pt-2 text-xl font-semibold"><dt>Total</dt><dd>{naira(totals.total)}</dd></div>
            </dl>
            {err && <p role="alert" className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-200">{err}</p>}
            <Button type="submit" className="mt-5 w-full py-3" disabled={busy || bothOff || !data.open.isOpen}>{busy ? "Sending…" : "Place order"}</Button>
            <p className="mt-3 text-center text-xs text-cream/50">The server re-checks prices and availability when you place the order.</p>
          </Card>
        </aside>
      </form>
    </div>
  );
}
