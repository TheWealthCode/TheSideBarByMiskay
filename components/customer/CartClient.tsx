"use client";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { naira } from "@/lib/format";
import { useMenu } from "./useMenu";

export default function CartClient() {
  const cart = useCart();
  const { data } = useMenu(15000);
  // flag cart lines whose product has since become unavailable
  const bad = (id: string) => {
    const p = data?.products.find((x) => x.id === id);
    return data && (!p || !p.visible || !p.orderable || p.status !== "available");
  };
  const anyBad = cart.items.some((i) => bad(i.productId));

  return (
    <div className="container-x max-w-3xl py-12">
      <h1 className="font-display text-6xl font-bold uppercase">Your cart</h1>
      {!cart.ready ? null : cart.items.length === 0 ? (
        <div className="mt-8">
          <p className="text-cream/70">Your cart is empty.</p>
          <Link href="/menu" className="btn btn-primary mt-4">Browse the menu</Link>
        </div>
      ) : (
        <>
          <ul className="mt-8 space-y-3">
            {cart.items.map((i) => (
              <li key={i.key} className={`glass rounded-2xl p-4 ${bad(i.productId) ? "border-red-400/50" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{i.name}{i.variantName ? ` — ${i.variantName}` : ""}</p>
                    {i.optionLabels.map((l) => <p key={l} className="text-sm text-cream/60">{l}</p>)}
                    {i.removedLabels.length > 0 && <p className="text-sm text-cream/60">No {i.removedLabels.join(", ")}</p>}
                    {i.note && <p className="text-sm italic text-cream/60">“{i.note}”</p>}
                    {bad(i.productId) && <p role="alert" className="mt-1 text-sm text-danger">No longer available — please remove it.</p>}
                  </div>
                  <p className="font-semibold">{naira(i.unitPrice * i.qty)}</p>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button className="btn btn-ghost h-9 w-9 !p-0" aria-label={`Fewer ${i.name}`} onClick={() => cart.setQty(i.key, i.qty - 1)}>−</button>
                    <span className="w-6 text-center">{i.qty}</span>
                    <button className="btn btn-ghost h-9 w-9 !p-0" aria-label={`More ${i.name}`} onClick={() => cart.setQty(i.key, i.qty + 1)}>+</button>
                  </div>
                  <button className="text-sm text-cream/60 underline hover:text-danger" onClick={() => cart.remove(i.key)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="glass mt-6 flex items-center justify-between rounded-2xl p-5">
            <span className="text-cream/70">Subtotal (delivery fee at checkout)</span>
            <span className="text-2xl font-semibold">{naira(cart.subtotal)}</span>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/menu" className="btn btn-ghost">Add more</Link>
            {anyBad ? <span className="btn btn-primary opacity-50" aria-disabled>Remove unavailable items to continue</span> : <Link href="/checkout" className="btn btn-primary">Checkout</Link>}
          </div>
        </>
      )}
    </div>
  );
}
