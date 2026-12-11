import type { Availability, Ingredient, Product, ProductView, Settings } from "./types";

export type StatusMap = Record<string, Availability | undefined>;

export function isAvailable(s: Availability | undefined): boolean {
  return !s || s === "available";
}

/**
 * Work out what the customer sees for one product.
 *  - manual product status wins
 *  - tracked stock at zero = out of stock
 *  - an unavailable ESSENTIAL ingredient switches the product off ("auto") or just flags it for staff ("flag")
 *  - unavailable optional ingredients simply disable the matching choices / removable extras
 */
export function buildProductView(
  p: Product,
  productStatus: StatusMap,
  ingredientStatus: StatusMap,
  ingredientNames: Record<string, string>,
  stock: Record<string, number>,
  rule: Settings["ordering"]["essentialRule"],
): ProductView {
  let status: Availability = productStatus[p.id] ?? "available";
  let reason: string | undefined;
  const flagged: string[] = [];

  const stockLeft = p.trackStock ? Math.max(0, stock[p.id] ?? 0) : null;
  if (status === "available" && p.trackStock && (stockLeft ?? 0) <= 0) {
    status = "out_of_stock";
  }

  const unavailableIngredients: ProductView["unavailableIngredients"] = [];
  for (const pi of p.ingredients ?? []) {
    const st = ingredientStatus[pi.ingredientId] ?? "available";
    if (st !== "available") {
      const name = ingredientNames[pi.ingredientId] ?? pi.ingredientId;
      unavailableIngredients.push({ id: pi.ingredientId, name, status: st });
      if (pi.essential) {
        flagged.push(name);
        if (rule === "auto" && status === "available") {
          status = st === "out_of_stock" ? "out_of_stock" : "unavailable";
          reason = `${name} is ${st === "out_of_stock" ? "out of stock" : "unavailable"} today`;
        }
      }
    }
  }

  const choiceStatus: Record<string, Availability> = {};
  for (const g of p.optionGroups ?? []) {
    for (const c of g.choices) {
      if (c.ingredientId) {
        const st = ingredientStatus[c.ingredientId] ?? "available";
        if (st !== "available") choiceStatus[`${g.id}:${c.id}`] = st;
      }
    }
  }

  const variantStatus: Record<string, Availability> = {};
  for (const v of p.variants ?? []) {
    if (v.ingredientId) {
      const st = ingredientStatus[v.ingredientId] ?? "available";
      if (st !== "available") variantStatus[v.id] = st;
    }
  }
  if (p.variants?.length && p.variants.every((v) => variantStatus[v.id]) && status === "available") {
    status = "unavailable";
    reason = "Currently unavailable";
  }
  if (status === "unavailable" && !reason) reason = "Temporarily unavailable";
  if (status === "out_of_stock" && !reason) reason = "Out of stock";

  return {
    ...p,
    status,
    reason,
    stockLeft,
    flagged: flagged.length ? flagged : undefined,
    unavailableIngredients,
    choiceStatus,
    variantStatus,
  };
}

export function ingredientNameMap(list: Ingredient[]): Record<string, string> {
  const m: Record<string, string> = {};
  for (const i of list) m[i.id] = i.name;
  return m;
}
