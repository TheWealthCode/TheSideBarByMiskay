import type { LineSelection, Product } from "./types";

/** Unit price for one item given the customer's selection. Server recomputes this at checkout — never trust the client. */
export function unitPrice(product: Product, sel: Pick<LineSelection, "variantId" | "options">): number {
  let price = product.price;
  if (product.variants?.length) {
    const v = product.variants.find((x) => x.id === sel.variantId) ?? product.variants[0];
    price = v.price;
  }
  for (const g of product.optionGroups ?? []) {
    for (const cid of sel.options?.[g.id] ?? []) {
      const c = g.choices.find((x) => x.id === cid);
      if (c) price += c.priceDelta;
    }
  }
  return price;
}

export function fromPrice(product: Product): number {
  if (product.variants?.length) return Math.min(...product.variants.map((v) => v.price));
  return product.price;
}

/** Stable key so identical selections merge in the cart. */
export function lineKey(sel: LineSelection): string {
  const opts = Object.keys(sel.options || {})
    .sort()
    .map((g) => `${g}:${[...(sel.options[g] || [])].sort().join("+")}`)
    .join("|");
  return [sel.productId, sel.variantId ?? "", opts, [...(sel.removed || [])].sort().join("+"), (sel.note || "").trim()].join("#");
}
