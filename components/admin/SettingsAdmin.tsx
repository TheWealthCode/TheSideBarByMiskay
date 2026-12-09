"use client";
import { useEffect, useState } from "react";
import LocationMap from "@/components/customer/LocationMap";
import { Button, Field, Input, Select, Spinner, Textarea, Toggle, useToast } from "@/components/ui/kit";
import { api } from "@/lib/client";
import { DAY_NAMES } from "@/lib/format";
import type { PackageDeal, Settings } from "@/lib/types";

const TABS = ["Business", "Location", "Hours", "Delivery & pickup", "Ordering", "Content", "Packages", "Appearance"] as const;
type Tab = (typeof TABS)[number];
const SECTIONS: Record<Tab, (keyof Settings)[]> = {
  Business: ["business"], Location: ["location"], Hours: ["hours"], "Delivery & pickup": ["fulfilment"], Ordering: ["ordering", "payments"], Content: ["content"], Packages: ["packages"], Appearance: ["appearance"],
};
const num = (v: string) => (v === "" ? 0 : Number(v));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `z-${Math.random().toString(36).slice(2, 6)}`;

function Row({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return <div className="flex items-start gap-3"><Toggle label={label} checked={checked} onChange={onChange} /><div><p className="text-sm font-medium">{label}</p>{hint && <p className="text-xs text-cream/50">{hint}</p>}</div></div>;
}

export default function SettingsAdmin() {
  const toast = useToast();
  const [s, setS] = useState<Settings | null>(null);
  const [tab, setTab] = useState<Tab>("Business");
  const [busy, setBusy] = useState(false);
  const [pkgText, setPkgText] = useState<string[]>([]);
  useEffect(() => { api<{ settings: Settings }>("/api/admin/settings").then((r) => { setS(r.settings); setPkgText(r.settings.packages.map((p) => p.sections.map((x) => `${x.title}${x.pick ? ` [${x.pick}]` : ""}: ${x.items.join("; ")}`).join("\n"))); }); }, []);
  if (!s) return <div className="flex justify-center py-24"><Spinner /></div>;
  const up = <K extends keyof Settings>(k: K, patch: Partial<Settings[K]>) => setS((c) => ({ ...c!, [k]: Array.isArray(patch) ? patch : { ...(c![k] as object), ...patch } }));

  async function save() {
    if (!s) return;
    setBusy(true);
    try {
      let current = s;
      if (tab === "Packages") {
        const packages: PackageDeal[] = s.packages.map((p, i) => ({
          ...p, id: p.id || slug(p.name),
          sections: pkgText[i].split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
            const [head, ...rest] = l.split(":"); const m = head.match(/^(.*?)\s*(?:\[(.*)\])?$/);
            return { title: (m?.[1] ?? head).trim(), pick: m?.[2]?.trim() || undefined, items: rest.join(":").split(";").map((x) => x.trim()).filter(Boolean) };
          }),
        }));
        current = { ...s, packages };
      }
      const body: Record<string, unknown> = {};
      for (const k of SECTIONS[tab]) body[k] = current[k];
      const r = await api<{ settings: Settings }>("/api/admin/settings", { method: "PUT", body });
      setS(r.settings);
      toast("Settings saved — live on the website now");
    } catch (x) { toast(x instanceof Error ? x.message : "Couldn't save", "bad"); }
    setBusy(false);
  }

  const b = s.business, l = s.location, h = s.hours, d = s.fulfilment.delivery, p = s.fulfilment.pickup, o = s.ordering, c = s.content;
  return (
    <div>
      <h1 className="font-display text-5xl font-bold uppercase">Settings</h1>
      <div className="mt-5 flex flex-wrap gap-2" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`btn ${tab === t ? "btn-primary" : "btn-ghost"}`}>{t}</button>)}</div>
      <div className="glass mt-6 space-y-4 rounded-2xl p-5 sm:p-7">
        {tab === "Business" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Business name"><Input value={b.name} onChange={(e) => up("business", { name: e.target.value })} /></Field>
            <Field label="Tagline"><Input value={b.tagline} onChange={(e) => up("business", { tagline: e.target.value })} /></Field>
            <Field label="WhatsApp number" hint="Digits only with country code, e.g. 2349046146129. Payments and customer chats go here."><Input value={b.whatsapp} onChange={(e) => up("business", { whatsapp: e.target.value.replace(/\D/g, "") })} /></Field>
            <Field label="Phone"><Input value={b.phone} onChange={(e) => up("business", { phone: e.target.value })} /></Field>
            <Field label="Email"><Input value={b.email} onChange={(e) => up("business", { email: e.target.value })} /></Field>
            <Field label="Instagram handle"><Input value={b.instagram} onChange={(e) => up("business", { instagram: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Description"><Textarea value={b.description} onChange={(e) => up("business", { description: e.target.value })} /></Field></div>
          </div>
        )}
        {tab === "Location" && (
          <>
            <Field label="Address"><Input value={l.address} onChange={(e) => up("location", { address: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Latitude" hint="From Google Maps: right-click the pin → first number"><Input type="number" step="any" value={l.lat ?? ""} onChange={(e) => up("location", { lat: e.target.value === "" ? null : Number(e.target.value) })} /></Field>
              <Field label="Longitude"><Input type="number" step="any" value={l.lng ?? ""} onChange={(e) => up("location", { lng: e.target.value === "" ? null : Number(e.target.value) })} /></Field>
              <Field label="Google Place ID (optional)"><Input value={l.placeId} onChange={(e) => up("location", { placeId: e.target.value })} /></Field>
              <Field label="Google Maps share link (optional)" hint="Used by “Open in Google Maps”"><Input value={l.mapsUrl} onChange={(e) => up("location", { mapsUrl: e.target.value })} /></Field>
            </div>
            <Field label="Directions note"><Textarea value={l.description} onChange={(e) => up("location", { description: e.target.value })} /></Field>
            <Field label="Parking note"><Input value={l.parkingNote} onChange={(e) => up("location", { parkingNote: e.target.value })} /></Field>
            <p className="label">Preview (save to update)</p>
            <LocationMap settings={s} compact />
          </>
        )}
        {tab === "Hours" && (
          <>
            <Row label="Hours are confirmed" checked={h.verified} onChange={(v) => up("hours", { verified: v })} hint="Until switched on, the site shows no opening hours." />
            <Row label="Only accept orders during opening hours" checked={h.enforce} onChange={(v) => up("hours", { enforce: v })} />
            {h.days.map((day, i) => (
              <div key={day.day} className="grid grid-cols-[6rem_1fr_1fr_auto] items-center gap-2">
                <span className="text-sm">{DAY_NAMES[day.day]}</span>
                <Input type="time" aria-label={`${DAY_NAMES[day.day]} opens`} value={day.open} disabled={day.closed} onChange={(e) => up("hours", { days: h.days.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)) } as never)} />
                <Input type="time" aria-label={`${DAY_NAMES[day.day]} closes`} value={day.close} disabled={day.closed} onChange={(e) => up("hours", { days: h.days.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)) } as never)} />
                <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={day.closed} onChange={(e) => up("hours", { days: h.days.map((x, j) => (j === i ? { ...x, closed: e.target.checked } : x)) } as never)} />Closed</label>
              </div>
            ))}
          </>
        )}
        {tab === "Delivery & pickup" && (
          <>
            <h2 className="font-display text-2xl font-semibold uppercase">Delivery</h2>
            <Row label="Delivery enabled" checked={d.enabled} onChange={(v) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, enabled: v } } })} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Flat fee (₦)"><Input type="number" min={0} value={d.fee} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, fee: num(e.target.value) } } })} /></Field>
              <Field label="Free above (₦)"><Input type="number" min={0} value={d.freeAbove ?? ""} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, freeAbove: e.target.value === "" ? null : Number(e.target.value) } } })} /></Field>
              <Field label="Minimum order (₦)"><Input type="number" min={0} value={d.minOrder} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, minOrder: num(e.target.value) } } })} /></Field>
            </div>
            <Field label="Delivery time estimate"><Input value={d.estimate} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, estimate: e.target.value } } })} /></Field>
            <Field label="Fee note shown at checkout"><Input value={d.feeNote} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, feeNote: e.target.value } } })} /></Field>
            <p className="label">Delivery zones (a zone fee replaces the flat fee)</p>
            {d.zones.map((z, i) => (
              <div key={z.id} className="grid grid-cols-[1fr_8rem_auto] gap-2">
                <Input aria-label="Zone name" value={z.name} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, zones: d.zones.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) } } })} />
                <Input aria-label="Zone fee" type="number" min={0} value={z.fee} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, zones: d.zones.map((x, j) => (j === i ? { ...x, fee: num(e.target.value) } : x)) } } })} />
                <Button variant="ghost" onClick={() => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, zones: d.zones.filter((_, j) => j !== i) } } })}>✕</Button>
              </div>
            ))}
            <Button variant="ghost" onClick={() => setS({ ...s, fulfilment: { ...s.fulfilment, delivery: { ...d, zones: [...d.zones, { id: `z-${Date.now().toString(36)}`, name: "", fee: 0 }] } } })}>Add zone</Button>
            <h2 className="pt-4 font-display text-2xl font-semibold uppercase">Pickup</h2>
            <Row label="Pickup enabled" checked={p.enabled} onChange={(v) => setS({ ...s, fulfilment: { ...s.fulfilment, pickup: { ...p, enabled: v } } })} />
            <Row label="Let customers schedule a pickup time" checked={p.scheduling} onChange={(v) => setS({ ...s, fulfilment: { ...s.fulfilment, pickup: { ...p, scheduling: v } } })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Preparation time (minutes)"><Input type="number" min={0} value={p.prepMinutes} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, pickup: { ...p, prepMinutes: num(e.target.value) } } })} /></Field>
              <Field label="Time-slot step (minutes)"><Input type="number" min={5} value={p.slotMinutes} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, pickup: { ...p, slotMinutes: num(e.target.value) } } })} /></Field>
            </div>
            <Field label="Pickup instructions"><Textarea value={p.instructions} onChange={(e) => setS({ ...s, fulfilment: { ...s.fulfilment, pickup: { ...p, instructions: e.target.value } } })} /></Field>
          </>
        )}
        {tab === "Ordering" && (
          <>
            <Row label="Accepting orders" checked={o.accepting} onChange={(v) => up("ordering", { accepting: v })} hint="Switch off to pause all online orders immediately." />
            <Field label="Message when closed"><Input value={o.closedMessage} onChange={(e) => up("ordering", { closedMessage: e.target.value })} /></Field>
            <Row label="Require payment before preparation" checked={o.requirePaymentBeforeProcessing} onChange={(v) => up("ordering", { requirePaymentBeforeProcessing: v })} hint="Staff must mark payment received (after confirming on WhatsApp) before an order can be prepared." />
            <Field label="When an essential ingredient is out"><Select value={o.essentialRule} onChange={(e) => up("ordering", { essentialRule: e.target.value as "auto" | "flag" })}><option value="auto">Switch the dish off automatically</option><option value="flag">Keep it orderable but flag it</option></Select></Field>
            <Field label="Max quantity per item"><Input type="number" min={1} value={o.maxQtyPerLine} onChange={(e) => up("ordering", { maxQtyPerLine: num(e.target.value) })} /></Field>
            <Field label="Payment instructions shown to customers" hint="Payment is handled on WhatsApp — no bank details are stored on the site."><Textarea value={s.payments.instructions} onChange={(e) => setS({ ...s, payments: { ...s.payments, instructions: e.target.value } })} /></Field>
          </>
        )}
        {tab === "Content" && (
          <>
            <Field label="Announcement bar (leave empty to hide)"><Input value={c.announcement} onChange={(e) => up("content", { announcement: e.target.value })} /></Field>
            <Field label="Hero title"><Input value={c.heroTitle} onChange={(e) => up("content", { heroTitle: e.target.value })} /></Field>
            <Field label="Hero subtitle"><Textarea value={c.heroSubtitle} onChange={(e) => up("content", { heroSubtitle: e.target.value })} /></Field>
            <Field label="About page (one paragraph per line)"><Textarea className="min-h-[140px]" value={c.about.join("\n")} onChange={(e) => up("content", { about: e.target.value.split("\n").filter((x) => x.trim()) })} /></Field>
            <p className="label">FAQ</p>
            {c.faq.map((f, i) => (
              <div key={i} className="space-y-2 rounded-xl bg-black/20 p-3">
                <Input aria-label="Question" value={f.q} onChange={(e) => up("content", { faq: c.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
                <Textarea aria-label="Answer" value={f.a} onChange={(e) => up("content", { faq: c.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} />
                <Button variant="ghost" onClick={() => up("content", { faq: c.faq.filter((_, j) => j !== i) })}>Remove</Button>
              </div>
            ))}
            <Button variant="ghost" onClick={() => up("content", { faq: [...c.faq, { q: "", a: "" }] })}>Add question</Button>
          </>
        )}
        {tab === "Packages" && (
          <>
            <p className="text-sm text-cream/60">Packages are shown for information and booked on WhatsApp. Sections: one per line as <code>Title [pick note]: item; item; item</code>.</p>
            {s.packages.map((pk, i) => (
              <div key={i} className="space-y-2 rounded-xl bg-black/20 p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input aria-label="Name" placeholder="Name" value={pk.name} onChange={(e) => setS({ ...s, packages: s.packages.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                  <Input aria-label="Price" type="number" min={0} value={pk.price} onChange={(e) => setS({ ...s, packages: s.packages.map((x, j) => (j === i ? { ...x, price: num(e.target.value) } : x)) })} />
                  <Input aria-label="Price note" placeholder="per head" value={pk.priceNote} onChange={(e) => setS({ ...s, packages: s.packages.map((x, j) => (j === i ? { ...x, priceNote: e.target.value } : x)) })} />
                  <Input aria-label="When" placeholder="Sundays 9am–5pm" value={pk.when} onChange={(e) => setS({ ...s, packages: s.packages.map((x, j) => (j === i ? { ...x, when: e.target.value } : x)) })} />
                </div>
                <Textarea aria-label="Description" value={pk.description} onChange={(e) => setS({ ...s, packages: s.packages.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} />
                <Textarea aria-label="Sections" className="min-h-[120px] font-mono text-xs" value={pkgText[i] ?? ""} onChange={(e) => setPkgText((t) => t.map((x, j) => (j === i ? e.target.value : x)))} />
                <Button variant="ghost" onClick={() => { setS({ ...s, packages: s.packages.filter((_, j) => j !== i) }); setPkgText((t) => t.filter((_, j) => j !== i)); }}>Remove package</Button>
              </div>
            ))}
            <Button variant="ghost" onClick={() => { setS({ ...s, packages: [...s.packages, { id: "", name: "", price: 0, priceNote: "", when: "", description: "", sections: [] }] }); setPkgText((t) => [...t, ""]); }}>Add package</Button>
          </>
        )}
        {tab === "Appearance" && (
          <Field label="Accent colour"><div className="flex items-center gap-3"><input type="color" aria-label="Accent colour" value={s.appearance.accent} onChange={(e) => up("appearance", { accent: e.target.value })} className="h-10 w-16 rounded" /><Input className="max-w-[9rem]" value={s.appearance.accent} onChange={(e) => up("appearance", { accent: e.target.value })} /></div></Field>
        )}
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</Button>
      </div>
    </div>
  );
}
