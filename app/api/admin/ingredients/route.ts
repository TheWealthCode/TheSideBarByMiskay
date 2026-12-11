import { body, json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { getInventoryView } from "@/lib/menu";
import { ingredientSchema } from "@/lib/schemas";
import { audit, deleteIngredient, listIngredients, saveIngredient, setIngredientQty } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  return json(await getInventoryView());
});
export const POST = route(async (req) => {
  const a = await requireAdmin();
  const d = await body(req, ingredientSchema);
  const existing = await listIngredients();
  let id = d.id;
  if (!id) {
    const base = slugify(d.name) || "ingredient";
    id = base;
    for (let n = 2; existing.some((i) => i.id === id); n++) id = `${base}-${n}`;
  }
  const ing = { id, name: d.name, description: d.description, unit: d.unit, trackQty: d.trackQty, minThreshold: d.minThreshold ?? undefined };
  await saveIngredient(ing);
  if (d.trackQty && d.qty !== undefined) await setIngredientQty(id, d.qty);
  await audit(a, d.id ? "ingredient.update" : "ingredient.create", ing.name);
  return json({ ingredient: ing });
});
export const DELETE = route(async (req) => {
  const a = await requireAdmin();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  await deleteIngredient(id);
  await audit(a, "ingredient.delete", id);
  return json({ ok: true });
});
