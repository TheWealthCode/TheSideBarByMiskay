import { body, json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { slugify } from "@/lib/format";
import { productSchema } from "@/lib/schemas";
import { audit, deleteProduct, getStockMap, listCategories, listIngredients, listProducts, saveProduct } from "@/lib/store";
import type { Product } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  const [products, categories, ingredients] = await Promise.all([listProducts(), listCategories(), listIngredients()]);
  return json({ products, categories, ingredients, stock: await getStockMap(products) });
});

export const POST = route(async (req) => {
  const a = await requireAdmin();
  const d = await body(req, productSchema);
  const [existing, categories, ingredients] = await Promise.all([listProducts(), listCategories(), listIngredients()]);
  if (!categories.some((c) => c.id === d.categoryId)) throw new ApiError(400, "Choose a valid category.");
  const ingIds = new Set(ingredients.map((i) => i.id));
  const refs = [
    ...(d.ingredients ?? []).map((x) => x.ingredientId),
    ...(d.variants ?? []).map((v) => v.ingredientId).filter(Boolean),
    ...(d.optionGroups ?? []).flatMap((g) => g.choices.map((c) => c.ingredientId).filter(Boolean)),
  ] as string[];
  const bad = refs.find((r) => !ingIds.has(r));
  if (bad) throw new ApiError(400, `Unknown ingredient "${bad}". Create it under Ingredients first.`);

  let id = d.id;
  if (!id) {
    const base = slugify(d.name) || "item";
    id = base;
    for (let n = 2; existing.some((p) => p.id === id); n++) id = `${base}-${n}`;
  }
  const clean = (s?: string) => (s ? s : undefined);
  const variants = d.variants?.length ? d.variants.map((v) => ({ ...v, ingredientId: clean(v.ingredientId) })) : undefined;
  const product: Product = {
    id,
    slug: id,
    categoryId: d.categoryId,
    name: d.name,
    description: d.description,
    price: variants ? Math.min(...variants.map((v) => v.price)) : d.price,
    variants,
    optionGroups: d.optionGroups?.length ? d.optionGroups.map((g) => ({ ...g, choices: g.choices.map((c) => ({ ...c, ingredientId: clean(c.ingredientId) })) })) : undefined,
    ingredients: d.ingredients?.length ? d.ingredients : undefined,
    trackStock: d.trackStock || undefined,
    tags: d.tags?.length ? d.tags : undefined,
    visible: d.visible,
    orderable: d.orderable,
    sortOrder: d.sortOrder,
    image: clean(d.image),
    ageRestricted: d.ageRestricted || undefined,
  };
  await saveProduct(product, d.stock ?? undefined);
  await audit(a, d.id ? "product.update" : "product.create", product.name, { price: product.price });
  return json({ product });
});

export const DELETE = route(async (req) => {
  const a = await requireAdmin();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  await deleteProduct(id);
  await audit(a, "product.delete", id);
  return json({ ok: true });
});
