import { body, json, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { categorySchema } from "@/lib/schemas";
import { audit, deleteCategory, listCategories, saveCategory } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireAdmin();
  return json({ categories: await listCategories() });
});
export const POST = route(async (req) => {
  const a = await requireAdmin();
  const d = await body(req, categorySchema);
  const existing = await listCategories();
  let id = d.id;
  if (!id) {
    const base = slugify(d.name) || "category";
    id = base;
    for (let n = 2; existing.some((c) => c.id === id); n++) id = `${base}-${n}`;
  }
  const cat = { id, slug: id, name: d.name, group: d.group, description: d.description, sortOrder: d.sortOrder, visible: d.visible };
  await saveCategory(cat);
  await audit(a, d.id ? "category.update" : "category.create", cat.name);
  return json({ category: cat });
});
export const DELETE = route(async (req) => {
  const a = await requireAdmin();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  await deleteCategory(id);
  await audit(a, "category.delete", id);
  return json({ ok: true });
});
