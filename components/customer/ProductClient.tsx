"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Spinner, useToast } from "@/components/ui/kit";
import { useCart } from "@/lib/cart";
import { naira } from "@/lib/format";
import { unitPrice } from "@/lib/pricing";
import { waLink } from "@/lib/whatsapp";
import { useMenu } from "./useMenu";

export default function ProductClient({ slug }: { slug: string }) {
  const { data, error } = useMenu(15000);
  const cart = useCart();
  const toast = useToast();
  const router = useRouter();
  const p = data?.products.find((x) => x.slug === slug && x.visible);

  const [variantId, setVariantId] = useState<string | undefined>();
  const [options, setOptions] = useState<Record<string, string[]>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");

  // default to the first variant that is still available
  useEffect(() => {
    if (p?.variants?.length && !variantId) setVariantId((p.variants.find((v) => !p.variantStatus[v.id]) ?? p.variants[0]).id);
  }, [p, variantId]);

  const price = useMemo(() => (p ? unitPrice(p, { variantId, options }) : 0), [p, variantId, options]);

  if (!data) return <div className="container-x flex justify-center py-32">{error ? <p role="alert" className="text-danger">{error}</p> : <Spinner />}</div>;
  if (!p) {
    return (
      <div className="container-x py-24 text-center">
        <h1 className="font-display text-5xl font-bold uppercase">Not on the menu</h1>
        <Link href="/menu" className="btn btn-primary mt-6">Back to the menu</Link>
      </div>
    );
  }

  const settings = data.settings;
  const unavailable = p.status !== "available";
  const missingRequired = (p.optionGroups ?? []).filter((g) => g.required && !(options[g.id]?.length));
  const canAdd = p.orderable && !unavailable && data.open.isOpen && missingRequired.length === 0 && !(p.variants?.length && !variantId);

  function toggleChoice(gid: string, cid: string, max: number) {
    setOptions((cur) => {
      const have = cur[gid] ?? [];
      if (have.includes(cid)) return { ...cur, [gid]: have.filter((x) => x !== cid) };
      if (max === 1) return { ...cur, [gid]: [cid] };
      if (have.length >= max) return cur;
      return { ...cur, [gid]: [...have, cid] };
    });
  }

  function add(goCart: boolean) {
    if (!p) return;
    const v = p.variants?.find((x) => x.id === variantId);
    const optionLabels: string[] = [];
    for (const g of p.optionGroups ?? []) for (const cid of options[g.id] ?? []) optionLabels.push(`${g.name}: ${g.choices.find((c) => c.id === cid)?.name}`);
    cart.add({
      productId: p.id,
      name: p.name,
      variantId,
      variantName: v?.name,
      options,
      optionLabels,
      removed,
      removedLabels: removed.map((id) => id.replace(/-/g, " ")),
      qty,
      unitPrice: price,
      note: note.trim() || undefined,
    });
    toast(`${p.name} added to your cart`);
    if (goCart) router.push("/cart");
  }

  return (
    <div className="container-x max-w-3xl py-12">
      <Link href="/menu" className="text-sm text-sage hover:underline">← Menu</Link>
      <h1 className="mt-3 font-display text-5xl font-bold uppercase sm:text-6xl">{p.name}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-2xl font-semibold text-sage">{p.orderable ? naira(price) : "Price coming soon"}</span>
        {unavailable && <Badge tone="bad">{p.reason ?? "Unavailable"}</Badge>}
        {p.ageRestricted && <Badge>18+ · ID may be requested</Badge>}
      </div>
      <p className="mt-4 text-cream/75">{p.description}</p>

      {!p.orderable && (
        <div className="glass mt-8 rounded-2xl p-5">
          <p>This one isn&apos;t in the online cart yet. Ask us about it on WhatsApp.</p>
          <a className="btn btn-primary mt-3" target="_blank" rel="noopener noreferrer" href={waLink(settings.business.whatsapp, `Hello, I'd like to ask about the ${p.name}.`)}>Ask on WhatsApp</a>
        </div>
      )}

      {p.orderable && (
        <div className="mt-8 space-y-7">
          {p.variants && p.variants.length > 0 && (
            <fieldset>
              <legend className="label">Choose a size / type</legend>
              <div className="flex flex-wrap gap-2">
                {p.variants.map((v) => {
                  const off = !!p.variantStatus[v.id];
                  return (
                    <button key={v.id} type="button" disabled={off} aria-pressed={variantId === v.id} onClick={() => setVariantId(v.id)} className={`btn ${variantId === v.id ? "btn-primary" : "btn-ghost"}`}>
                      {v.name} · {naira(v.price)} {off && "(unavailable)"}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {p.optionGroups?.map((g) => (
            <fieldset key={g.id}>
              <legend className="label">{g.name} {g.required ? "(required)" : g.max > 1 ? `(up to ${g.max})` : "(optional)"}</legend>
              <div className="flex flex-wrap gap-2">
                {g.choices.map((c) => {
                  const off = !!p.choiceStatus[`${g.id}:${c.id}`];
                  const on = options[g.id]?.includes(c.id);
                  return (
                    <button key={c.id} type="button" disabled={off} aria-pressed={!!on} onClick={() => toggleChoice(g.id, c.id, g.max)} className={`btn ${on ? "btn-primary" : "btn-ghost"}`}>
                      {c.name}{c.priceDelta ? ` (+${naira(c.priceDelta)})` : ""} {off && "· unavailable"}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}

          {p.ingredients?.some((i) => i.removable) && (
            <fieldset>
              <legend className="label">Leave out</legend>
              <div className="flex flex-wrap gap-2">
                {p.ingredients.filter((i) => i.removable).map((i) => {
                  const name = i.ingredientId.replace(/-/g, " ");
                  const on = removed.includes(i.ingredientId);
                  return (
                    <button key={i.ingredientId} type="button" aria-pressed={on} onClick={() => setRemoved((r) => (on ? r.filter((x) => x !== i.ingredientId) : [...r, i.ingredientId]))} className={`btn capitalize ${on ? "btn-danger" : "btn-ghost"}`}>
                      {on ? "No " : ""}{name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <label className="block">
            <span className="label">Note for the kitchen (optional)</span>
            <input className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Allergies, how you like it cooked…" />
          </label>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3" role="group" aria-label="Quantity">
              <button className="btn btn-ghost h-10 w-10 !p-0" aria-label="Fewer" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span aria-live="polite" className="w-8 text-center text-lg font-semibold">{qty}</span>
              <button className="btn btn-ghost h-10 w-10 !p-0" aria-label="More" onClick={() => setQty((q) => Math.min(settings.ordering.maxQtyPerLine, q + 1))}>+</button>
            </div>
            <Button disabled={!canAdd} onClick={() => add(false)}>Add to cart · {naira(price * qty)}</Button>
            <Button variant="ghost" disabled={!canAdd} onClick={() => add(true)}>Buy now</Button>
          </div>
          {missingRequired.length > 0 && <p className="text-sm text-amber-200">Please choose: {missingRequired.map((g) => g.name).join(", ")}</p>}
          {!data.open.isOpen && <p className="text-sm text-amber-200">{data.open.message}</p>}
          {p.flagged?.length ? <p className="text-sm text-amber-200">Heads-up: {p.flagged.join(", ")} may be limited today — we&apos;ll confirm on WhatsApp.</p> : null}
        </div>
      )}
    </div>
  );
}
