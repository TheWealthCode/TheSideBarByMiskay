import { buildProductView, ingredientNameMap } from "./availability";
import { openStatus } from "./hours";
import {
  getIngredientQty,
  getIngredientStatuses,
  getProductStatuses,
  getSettings,
  getStockMap,
  listCategories,
  listIngredients,
  listProducts,
} from "./store";
import type { Ingredient, MenuPayload, ProductView } from "./types";

/** Live menu for the customer site: hidden items removed, availability merged in. */
export async function getMenuPayload(): Promise<MenuPayload> {
  const [settings, categories, products, ingredients, pStatus, iStatus] = await Promise.all([
    getSettings(),
    listCategories(),
    listProducts(),
    listIngredients(),
    getProductStatuses(),
    getIngredientStatuses(),
  ]);
  const stock = await getStockMap(products);
  const names = ingredientNameMap(ingredients);
  const visibleCats = categories.filter((c) => c.visible);
  const catIds = new Set(visibleCats.map((c) => c.id));
  const views: ProductView[] = products
    .filter((p) => p.visible && catIds.has(p.categoryId))
    .map((p) => buildProductView(p, pStatus, iStatus, names, stock, settings.ordering.essentialRule));
  return { categories: visibleCats, products: views, settings, open: openStatus(settings), generatedAt: Date.now() };
}

/** Small payload the customer menu polls so ingredient/product changes appear within seconds. */
export async function getAvailabilityPayload() {
  const [settings, products, ingredients, pStatus, iStatus] = await Promise.all([
    getSettings(),
    listProducts(),
    listIngredients(),
    getProductStatuses(),
    getIngredientStatuses(),
  ]);
  const stock = await getStockMap(products);
  const names = ingredientNameMap(ingredients);
  const out: Record<string, Pick<ProductView, "status" | "reason" | "stockLeft" | "choiceStatus" | "variantStatus" | "unavailableIngredients">> = {};
  for (const p of products) {
    const v = buildProductView(p, pStatus, iStatus, names, stock, settings.ordering.essentialRule);
    out[p.id] = {
      status: v.status,
      reason: v.reason,
      stockLeft: v.stockLeft,
      choiceStatus: v.choiceStatus,
      variantStatus: v.variantStatus,
      unavailableIngredients: v.unavailableIngredients,
    };
  }
  return { products: out, open: openStatus(settings), generatedAt: Date.now() };
}

export interface IngredientRow extends Ingredient {
  status: import("./types").Availability;
  qty: number | null;
  low: boolean;
  usedBy: { id: string; name: string; essential: boolean }[];
}

/** Everything the staff availability screen and admin inventory screen need. */
export async function getInventoryView() {
  const [settings, categories, products, ingredients, pStatus, iStatus, qty] = await Promise.all([
    getSettings(),
    listCategories(),
    listProducts(),
    listIngredients(),
    getProductStatuses(),
    getIngredientStatuses(),
    getIngredientQty(),
  ]);
  const stock = await getStockMap(products);
  const names = ingredientNameMap(ingredients);
  const productRows = products.map((p) => {
    const v = buildProductView(p, pStatus, iStatus, names, stock, settings.ordering.essentialRule);
    return {
      id: p.id,
      name: p.name,
      categoryId: p.categoryId,
      manualStatus: (pStatus[p.id] ?? "available") as import("./types").Availability,
      status: v.status,
      reason: v.reason,
      flagged: v.flagged,
      trackStock: !!p.trackStock,
      stock: p.trackStock ? (stock[p.id] ?? 0) : null,
      visible: p.visible,
    };
  });
  const ingredientRows: IngredientRow[] = ingredients.map((i) => {
    const q = i.trackQty ? (qty[i.id] ?? 0) : null;
    return {
      ...i,
      status: iStatus[i.id] ?? "available",
      qty: q,
      low: i.trackQty && i.minThreshold != null && (q ?? 0) <= i.minThreshold,
      usedBy: products
        .filter((p) => p.ingredients?.some((x) => x.ingredientId === i.id))
        .map((p) => ({ id: p.id, name: p.name, essential: !!p.ingredients?.find((x) => x.ingredientId === i.id)?.essential })),
    };
  });
  return { categories, products: productRows, ingredients: ingredientRows };
}
