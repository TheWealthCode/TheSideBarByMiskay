"use client";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Field, Input, Modal, Select, Spinner, Textarea, Toggle, useToast } from "@/components/ui/kit";
import { api } from "@/lib/client";
import { naira } from "@/lib/format";
import type { Category, Ingredient, OptionGroup, Product, Variant } from "@/lib/types";

interface Data { products: Product[]; categories: Category[]; ingredients: Ingredient[]; stock: Record<string, number> }
type PForm = Partial<Product> & { stock?: number | null };
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 7)}`;

export default function MenuAdmin() {
  const toast = useToast();
  const [d, setD] = useState<Data | null>(null);
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<PForm | null>(null);
  const [catEdit, setCatEdit] = useState<Partial<Category> | null>(null);
  const load = useCallback(async () => setD(await api<Data>("/api/admin/products")), []);
  useEffect(() => { load(); }, [load]);

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      await api("/api/admin/products", {
        body: {
          id: edit.id, categoryId: edit.categoryId, name: edit.name, description: edit.description ?? "", price: Math.round(Number(edit.price ?? 0)),
          variants: edit.variants?.length ? edit.variants.map((v) => ({ ...v, price: Math.round(Number(v.price)) })) : undefined,
          optionGroups: edit.optionGroups?.length ? edit.optionGroups.map((g) => ({ ...g, choices: g.choices.map((c) => ({ ...c, priceDelta: Math.round(Number(c.priceDelta)) })) })) : undefined,
          ingredients: edit.ingredients ?? [], trackStock: !!edit.trackStock, stock: edit.trackStock ? Number(edit.stock ?? 0) : null,
          visible: edit.visible ?? true, orderable: edit.orderable ?? true, sortOrder: Number(edit.sortOrder ?? 0), ageRestricted: edit.ageRestricted || undefined,
        },
      });
      setEdit(null); toast("Product saved"); load();
    } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function delProduct(p: Product) {
    if (!confirm(`Delete ${p.name}?`)) return;
    try { await api(`/api/admin/products?id=${encodeURIComponent(p.id)}`, { method: "DELETE" }); toast("Deleted"); load(); } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function saveCat(e: React.FormEvent) {
    e.preventDefault();
    if (!catEdit) return;
    try { await api("/api/admin/categories", { body: { id: catEdit.id, name: catEdit.name, group: catEdit.group ?? "food", description: catEdit.description, sortOrder: Number(catEdit.sortOrder ?? 0), visible: catEdit.visible ?? true } }); setCatEdit(null); toast("Category saved"); load(); }
    catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function delCat(c: Category) {
    if (!confirm(`Delete category ${c.name}?`)) return;
    try { await api(`/api/admin/categories?id=${encodeURIComponent(c.id)}`, { method: "DELETE" }); toast("Deleted"); load(); } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  if (!d) return <div className="flex justify-center py-24"><Spinner /></div>;
  const term = q.trim().toLowerCase();
  const shown = d.products.filter((p) => (cat === "all" || p.categoryId === cat) && (!term || p.name.toLowerCase().includes(term)));
  const set = <K extends keyof PForm>(k: K, v: PForm[K]) => setEdit((cur) => ({ ...cur!, [k]: v }));
  const patchVariant = (i: number, v: Partial<Variant>) => set("variants", (edit!.variants ?? []).map((x, j) => (j === i ? { ...x, ...v } : x)));
  const patchGroup = (i: number, g: Partial<OptionGroup>) => set("optionGroups", (edit!.optionGroups ?? []).map((x, j) => (j === i ? { ...x, ...g } : x)));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-5xl font-bold uppercase">Menu</h1>
        <div className="flex gap-2"><Button variant="ghost" onClick={() => setCatEdit({ group: "food", visible: true, sortOrder: d.categories.length + 1 })}>New category</Button><Button onClick={() => setEdit({ categoryId: d.categories[0]?.id, price: 0, visible: true, orderable: true, ingredients: [], sortOrder: 0 })}>New product</Button></div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={() => setCat("all")} className={`btn ${cat === "all" ? "btn-primary" : "btn-ghost"}`}>All ({d.products.length})</button>
        {d.categories.map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={`btn ${cat === c.id ? "btn-primary" : "btn-ghost"}`}>{c.name}{!c.visible && " (hidden)"}</button>)}
      </div>
      {cat !== "all" && (() => { const c = d.categories.find((x) => x.id === cat)!; return c ? <p className="mt-3 text-sm"><button className="text-sage underline" onClick={() => setCatEdit(c)}>Edit category</button> · <button className="text-cream/60 underline" onClick={() => delCat(c)}>Delete category</button></p> : null; })()}
      <Input className="mt-4 max-w-sm" type="search" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-5 space-y-2">
        {shown.map((p) => (
          <li key={p.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
            <div className="min-w-0"><p className="font-semibold">{p.name} {!p.visible && <Badge tone="warn">Hidden</Badge>} {!p.orderable && <Badge tone="info">Info only</Badge>}</p><p className="text-xs text-cream/60">{p.orderable || p.price ? naira(p.variants?.length ? Math.min(...p.variants.map((v) => v.price)) : p.price) : "No price"} · {d.categories.find((c) => c.id === p.categoryId)?.name}{p.trackStock ? ` · stock ${d.stock[p.id] ?? 0}` : ""}</p></div>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setEdit({ ...p, stock: d.stock[p.id] ?? 0 })}>Edit</Button><Button variant="ghost" onClick={() => delProduct(p)}>Delete</Button></div>
          </li>
        ))}
      </ul>

      <Modal open={!!catEdit} onClose={() => setCatEdit(null)} title={catEdit?.id ? "Edit category" : "New category"}>
        {catEdit && (
          <form onSubmit={saveCat} className="space-y-3">
            <Field label="Name"><Input value={catEdit.name ?? ""} onChange={(e) => setCatEdit({ ...catEdit, name: e.target.value })} required /></Field>
            <Field label="Section"><Select value={catEdit.group} onChange={(e) => setCatEdit({ ...catEdit, group: e.target.value as Category["group"] })}><option value="food">Food</option><option value="drinks">Drinks</option><option value="bar">Bar</option></Select></Field>
            <Field label="Sort order"><Input type="number" value={catEdit.sortOrder ?? 0} onChange={(e) => setCatEdit({ ...catEdit, sortOrder: Number(e.target.value) })} /></Field>
            <div className="flex items-center gap-3"><Toggle label="Visible" checked={catEdit.visible ?? true} onChange={(v) => setCatEdit({ ...catEdit, visible: v })} /><span className="text-sm">Visible on the website</span></div>
            <Button type="submit" className="w-full">Save</Button>
          </form>
        )}
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit product" : "New product"} wide>
        {edit && (
          <form onSubmit={saveProduct} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name"><Input value={edit.name ?? ""} onChange={(e) => set("name", e.target.value)} required /></Field>
              <Field label="Category"><Select value={edit.categoryId} onChange={(e) => set("categoryId", e.target.value)}>{d.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Price (₦)" hint="Used when there are no sizes below"><Input type="number" min={0} value={edit.price ?? 0} onChange={(e) => set("price", Number(e.target.value))} /></Field>
              <Field label="Sort order"><Input type="number" value={edit.sortOrder ?? 0} onChange={(e) => set("sortOrder", Number(e.target.value))} /></Field>
            </div>
            <Field label="Description"><Textarea value={edit.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field>
            <div className="flex flex-wrap gap-5 text-sm">
              {([["visible", "Visible"], ["orderable", "Can be ordered online"], ["ageRestricted", "18+ (alcohol)"], ["trackStock", "Count stock"]] as const).map(([k, l]) => (
                <label key={k} className="flex items-center gap-2"><Toggle label={l} checked={!!edit[k]} onChange={(v) => set(k, v as never)} />{l}</label>
              ))}
            </div>
            {edit.trackStock && <Field label="Stock now"><Input type="number" min={0} value={edit.stock ?? 0} onChange={(e) => set("stock", Number(e.target.value))} /></Field>}

            <fieldset className="rounded-xl border border-white/10 p-3">
              <legend className="label px-1">Sizes / types</legend>
              {(edit.variants ?? []).map((v, i) => (
                <div key={v.id} className="mb-2 grid grid-cols-[1fr_7rem_1fr_auto] gap-2">
                  <Input aria-label="Name" placeholder="Name" value={v.name} onChange={(e) => patchVariant(i, { name: e.target.value })} />
                  <Input aria-label="Price" type="number" min={0} value={v.price} onChange={(e) => patchVariant(i, { price: Number(e.target.value) })} />
                  <Select aria-label="Needs ingredient" value={v.ingredientId ?? ""} onChange={(e) => patchVariant(i, { ingredientId: e.target.value || undefined })}><option value="">No ingredient link</option>{d.ingredients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                  <Button type="button" variant="ghost" onClick={() => set("variants", edit.variants!.filter((_, j) => j !== i))}>✕</Button>
                </div>
              ))}
              <Button type="button" variant="ghost" onClick={() => set("variants", [...(edit.variants ?? []), { id: uid("v"), name: "", price: 0 }])}>Add size</Button>
            </fieldset>

            <fieldset className="rounded-xl border border-white/10 p-3">
              <legend className="label px-1">Option groups (e.g. egg style, extras)</legend>
              {(edit.optionGroups ?? []).map((g, gi) => (
                <div key={g.id} className="mb-3 rounded-lg bg-black/20 p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_6rem_auto_auto]">
                    <Input aria-label="Group name" placeholder="Group name" value={g.name} onChange={(e) => patchGroup(gi, { name: e.target.value })} />
                    <Input aria-label="Max choices" type="number" min={1} value={g.max} onChange={(e) => patchGroup(gi, { max: Number(e.target.value) })} />
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={g.required} onChange={(e) => patchGroup(gi, { required: e.target.checked })} />Required</label>
                    <Button type="button" variant="ghost" onClick={() => set("optionGroups", edit.optionGroups!.filter((_, j) => j !== gi))}>Remove</Button>
                  </div>
                  {g.choices.map((c, ci) => (
                    <div key={c.id} className="mt-2 grid grid-cols-[1fr_7rem_1fr_auto] gap-2">
                      <Input aria-label="Choice" placeholder="Choice" value={c.name} onChange={(e) => patchGroup(gi, { choices: g.choices.map((x, j) => (j === ci ? { ...x, name: e.target.value } : x)) })} />
                      <Input aria-label="Extra price" type="number" value={c.priceDelta} onChange={(e) => patchGroup(gi, { choices: g.choices.map((x, j) => (j === ci ? { ...x, priceDelta: Number(e.target.value) } : x)) })} />
                      <Select aria-label="Needs ingredient" value={c.ingredientId ?? ""} onChange={(e) => patchGroup(gi, { choices: g.choices.map((x, j) => (j === ci ? { ...x, ingredientId: e.target.value || undefined } : x)) })}><option value="">No ingredient link</option>{d.ingredients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                      <Button type="button" variant="ghost" onClick={() => patchGroup(gi, { choices: g.choices.filter((_, j) => j !== ci) })}>✕</Button>
                    </div>
                  ))}
                  <Button type="button" variant="ghost" className="mt-2" onClick={() => patchGroup(gi, { choices: [...g.choices, { id: uid("c"), name: "", priceDelta: 0 }] })}>Add choice</Button>
                </div>
              ))}
              <Button type="button" variant="ghost" onClick={() => set("optionGroups", [...(edit.optionGroups ?? []), { id: uid("g"), name: "", required: false, max: 1, choices: [{ id: uid("c"), name: "", priceDelta: 0 }] }])}>Add option group</Button>
            </fieldset>

            <fieldset className="rounded-xl border border-white/10 p-3">
              <legend className="label px-1">Ingredients used</legend>
              <p className="mb-2 text-xs text-cream/50">Essential = the dish can&apos;t be made without it, so it switches off when the ingredient does. Removable = customer may leave it out.</p>
              {(edit.ingredients ?? []).map((pi, i) => (
                <div key={pi.ingredientId} className="mb-2 flex flex-wrap items-center gap-3 text-sm">
                  <span className="min-w-[8rem] font-medium">{d.ingredients.find((x) => x.id === pi.ingredientId)?.name ?? pi.ingredientId}</span>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={pi.essential} onChange={(e) => set("ingredients", edit.ingredients!.map((x, j) => (j === i ? { ...x, essential: e.target.checked } : x)))} />Essential</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={pi.removable} onChange={(e) => set("ingredients", edit.ingredients!.map((x, j) => (j === i ? { ...x, removable: e.target.checked } : x)))} />Removable</label>
                  <button type="button" className="text-cream/50 underline" onClick={() => set("ingredients", edit.ingredients!.filter((_, j) => j !== i))}>remove</button>
                </div>
              ))}
              <Select aria-label="Add ingredient" value="" onChange={(e) => e.target.value && set("ingredients", [...(edit.ingredients ?? []), { ingredientId: e.target.value, essential: true, removable: false }])}>
                <option value="">Add an ingredient…</option>
                {d.ingredients.filter((x) => !edit.ingredients?.some((pi) => pi.ingredientId === x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </Select>
            </fieldset>
            <Button type="submit" className="w-full">Save product</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
