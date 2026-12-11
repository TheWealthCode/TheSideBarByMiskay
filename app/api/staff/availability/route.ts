import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { requireActor } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { getInventoryView } from "@/lib/menu";
import {
  audit,
  getIngredientQty,
  getProduct,
  listIngredients,
  pushNotification,
  setIngredientQty,
  setIngredientStatus,
  setProductStatus,
  setStock,
} from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireActor("inventory.manage");
  return json(await getInventoryView());
});

const status = z.enum(["available", "unavailable", "out_of_stock"]);
const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ingredient"), id: z.string().min(1).max(80), status: status.optional(), qty: z.number().min(0).max(1_000_000).optional() }),
  z.object({ kind: z.literal("product"), id: z.string().min(1).max(80), status: status.optional(), stock: z.number().int().min(0).max(100000).optional() }),
]);

/**
 * Staff toggle availability. Written to Redis immediately; the customer menu polls /api/availability and the
 * server re-checks everything at checkout, so an unavailable ingredient can never be ordered.
 */
export const POST = route(async (req) => {
  const actor = await requireActor("inventory.manage");
  const d = await body(req, schema);
  if (d.kind === "ingredient") {
    const ing = (await listIngredients()).find((i) => i.id === d.id);
    if (!ing) throw new ApiError(404, "Ingredient not found.");
    if (d.status) {
      await setIngredientStatus(d.id, d.status);
      await audit(actor, "inventory.ingredient.status", ing.name, { status: d.status });
      if (d.status !== "available") {
        await pushNotification("both", { kind: "stock", title: `${ing.name}: ${d.status === "out_of_stock" ? "out of stock" : "unavailable"}`, body: `Set by ${actor.name}` });
      }
    }
    if (d.qty !== undefined) {
      await setIngredientQty(d.id, d.qty);
      await audit(actor, "inventory.ingredient.qty", ing.name, { qty: d.qty });
      if (ing.trackQty && ing.minThreshold != null && d.qty <= ing.minThreshold) {
        await pushNotification("admin", { kind: "stock", title: `Low stock: ${ing.name}`, body: `${d.qty} ${ing.unit} left` });
      }
    }
    const qty = await getIngredientQty();
    return json({ ok: true, qty: qty[d.id] ?? null });
  }
  const p = await getProduct(d.id);
  if (!p) throw new ApiError(404, "Product not found.");
  if (d.status) {
    await setProductStatus(d.id, d.status);
    await audit(actor, "inventory.product.status", p.name, { status: d.status });
    if (d.status !== "available") await pushNotification("both", { kind: "stock", title: `${p.name}: ${d.status === "out_of_stock" ? "out of stock" : "unavailable"}`, body: `Set by ${actor.name}` });
  }
  if (d.stock !== undefined) {
    if (!p.trackStock) throw new ApiError(400, "Stock counting isn't switched on for this product (Editor → Menu).");
    await setStock(d.id, d.stock);
    await audit(actor, "inventory.product.stock", p.name, { stock: d.stock });
  }
  return json({ ok: true });
});
