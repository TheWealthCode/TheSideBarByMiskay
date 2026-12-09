// Logic tests against an in-memory Redis fake (no network needed). Run: npm test
import assert from "node:assert/strict";
import { setRedisForTests } from "../lib/redis";
import { LUA_SCRIPTS, createOrder, markPayment, transitionOrder, getOrder, customerView, staffView, addStaffNote } from "../lib/orders";
import { ensureSeed, getProduct, saveProduct, setIngredientStatus, getSettings, saveSettings } from "../lib/store";
import { getMenuPayload } from "../lib/menu";
import { validateSeed, SEED_PRODUCTS } from "../lib/seed";
import { unitPrice } from "../lib/pricing";
import type { Actor, CheckoutInput } from "../lib/types";

// ───────── minimal in-memory Redis ─────────
const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
class FakeRedis {
  kv = new Map<string, unknown>();
  h = new Map<string, Record<string, unknown>>();
  z = new Map<string, Map<string, number>>();
  l = new Map<string, string[]>();
  s = new Map<string, Set<string>>();
  async get(k: string) { return this.kv.has(k) ? clone(this.kv.get(k)) : null; }
  async set(k: string, v: unknown, o?: { nx?: boolean; ex?: number }) { if (o?.nx && this.kv.has(k)) return null; this.kv.set(k, clone(v)); return "OK"; }
  async del(...ks: string[]) { let n = 0; for (const k of ks) for (const m of [this.kv, this.h, this.z, this.l, this.s] as Map<string, unknown>[]) if (m.delete(k)) n++; return n; }
  async incr(k: string) { return this.incrby(k, 1); }
  async decr(k: string) { return this.incrby(k, -1); }
  async incrby(k: string, n: number) { const v = Number(this.kv.get(k) ?? 0) + n; this.kv.set(k, v); return v; }
  async expire() { return 1; }
  async mget(...ks: string[]) { return ks.flat().map((k) => (this.kv.has(k) ? clone(this.kv.get(k)) : null)); }
  async hset(k: string, o: Record<string, unknown>) { const cur = this.h.get(k) ?? {}; for (const [f, v] of Object.entries(o)) cur[f] = clone(v); this.h.set(k, cur); return Object.keys(o).length; }
  async hget(k: string, f: string) { const v = this.h.get(k)?.[f]; return v === undefined ? null : clone(v); }
  async hgetall(k: string) { const v = this.h.get(k); return v && Object.keys(v).length ? clone(v) : null; }
  async hdel(k: string, ...fs: string[]) { const cur = this.h.get(k); let n = 0; for (const f of fs.flat()) if (cur && f in cur) { delete cur[f]; n++; } return n; }
  async lpush(k: string, ...v: string[]) { const a = this.l.get(k) ?? []; a.unshift(...v); this.l.set(k, a); return a.length; }
  async ltrim(k: string, a: number, b: number) { this.l.set(k, (this.l.get(k) ?? []).slice(a, b + 1)); return "OK"; }
  async lrange(k: string, a: number, b: number) { return (this.l.get(k) ?? []).slice(a, b + 1); }
  async sadd(k: string, ...v: string[]) { const s = this.s.get(k) ?? new Set(); v.forEach((x) => s.add(x)); this.s.set(k, s); return 1; }
  async srem(k: string, ...v: string[]) { v.forEach((x) => this.s.get(k)?.delete(x)); return 1; }
  async smembers(k: string) { return [...(this.s.get(k) ?? [])]; }
  async scard(k: string) { return this.s.get(k)?.size ?? 0; }
  zadd(k: string, e: { score: number; member: string }) { const m = this.z.get(k) ?? new Map(); m.set(e.member, e.score); this.z.set(k, m); return 1; }
  async zrem(k: string, m: string) { this.z.get(k)?.delete(m); return 1; }
  async zrange(k: string, a: number | string, b: number | string, o: { byScore?: boolean; rev?: boolean; offset?: number; count?: number } = {}) {
    let items = [...(this.z.get(k) ?? new Map<string, number>()).entries()];
    if (o.byScore) {
      const n = (x: number | string) => (x === "+inf" ? Infinity : x === "-inf" ? -Infinity : Number(x));
      const lo = Math.min(n(a), n(b)), hi = Math.max(n(a), n(b));
      items = items.filter(([, s]) => s >= lo && s <= hi);
    }
    items.sort((x, y) => (o.rev ? y[1] - x[1] : x[1] - y[1]));
    if (o.byScore) return items.slice(o.offset ?? 0, (o.offset ?? 0) + (o.count ?? items.length)).map(([m]) => m);
    return items.slice(Number(a), Number(b) + 1).map(([m]) => m);
  }
  async eval(script: string, keys: string[], args: unknown[]) {
    if (script === LUA_SCRIPTS.LUA_RESERVE) {
      for (let i = 0; i < keys.length; i++) if (Number(this.kv.get(keys[i]) ?? 0) < Number(args[i])) return i + 1;
      keys.forEach((k, i) => this.kv.set(k, Number(this.kv.get(k) ?? 0) - Number(args[i])));
      return 0;
    }
    if (script === LUA_SCRIPTS.LUA_CAS) {
      const cur = this.kv.get(keys[0]) as { version: number } | undefined;
      if (!cur) return -1;
      if (Number(cur.version) !== Number(args[0])) return 0;
      this.kv.set(keys[0], JSON.parse(args[1] as string));
      if (args[3] !== args[4]) { this.z.get(keys[1])?.delete(args[2] as string); this.zadd(keys[2], { score: Number(args[5]), member: args[2] as string }); }
      return 1;
    }
    throw new Error("unknown script");
  }
  multi() {
    const ops: (() => unknown)[] = [];
    const tx = { set: (k: string, v: unknown) => (ops.push(() => this.set(k, v)), tx), zadd: (k: string, e: { score: number; member: string }) => (ops.push(() => this.zadd(k, e)), tx), exec: async () => Promise.all(ops.map((f) => f())) };
    return tx;
  }
}

// ───────── tiny runner ─────────
let pass = 0, fail = 0;
async function t(name: string, fn: () => Promise<void> | void) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n      ${(e as Error).message}`); }
}
const rejects = async (fn: () => Promise<unknown>, re: RegExp) => { try { await fn(); } catch (e) { assert.match((e as Error).message, re); return; } assert.fail("expected rejection"); };

const owner: Actor = { realm: "admin", id: "a1", name: "Owner", role: "owner", perms: new Set(), isOwner: true };
const kitchen: Actor = { realm: "staff", id: "k1", name: "Cook", role: "kitchen", perms: new Set(["orders.view", "orders.prepare"]), isOwner: false };
let n = 0;
const base = (items: CheckoutInput["items"], extra: Partial<CheckoutInput> = {}): CheckoutInput => ({
  idempotencyKey: `test-key-${++n}-${Math.random()}`,
  customer: { name: "Ada Obi", phone: "08031234567" },
  fulfilment: { type: "pickup", pickupTime: null },
  items, ...extra,
});

async function main() {
  setRedisForTests(new FakeRedis());
  console.log("Seed");
  await t("seed data is internally consistent", () => assert.deepEqual(validateSeed(), []));
  await ensureSeed();
  const simple = SEED_PRODUCTS.find((p) => p.orderable && p.price > 0 && !p.variants?.length && !p.optionGroups?.some((g) => g.required) && !p.ingredients?.length);
  assert.ok(simple, "need a simple product");
  const withIng = SEED_PRODUCTS.find((p) => p.orderable && p.price > 0 && !p.variants?.length && !p.optionGroups?.some((g) => g.required) && p.ingredients?.some((i) => i.essential));
  assert.ok(withIng, "need a product with an essential ingredient");

  await t("menu payload loads with live availability", async () => {
    const m = await getMenuPayload();
    assert.ok(m.products.length > 50);
    assert.equal(m.open.isOpen, true);
  });
  await t("Short Rib Messy Burger is listed but not orderable (no price supplied)", async () => {
    const b = SEED_PRODUCTS.find((p) => /messy burger/i.test(p.name));
    assert.ok(b && !b.orderable);
    await rejects(() => createOrder(base([{ productId: b!.id, options: {}, removed: [], qty: 1 }])), /no longer on the menu/);
  });

  console.log("Ordering");
  let first = await createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 2 }]));
  await t("creates a pickup order with server-calculated totals", () => {
    assert.equal(first.status, "pending");
    assert.equal(first.payment.status, "unpaid");
    assert.equal(first.totals.subtotal, simple!.price * 2);
    assert.equal(first.totals.total, simple!.price * 2);
    assert.match(first.id, /^SB-\d{6}-001$/);
  });
  await t("same idempotency key returns the same order (double-tap safe)", async () => {
    const input = base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }]);
    const a = await createOrder(input);
    const b = await createOrder(input);
    assert.equal(a.id, b.id);
  });
  await t("client-side price tampering is impossible (price comes from the server)", async () => {
    const input = { ...base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }]), items: [{ productId: simple!.id, options: {}, removed: [], qty: 1, unitPrice: 1 } as never] };
    const o = await createOrder(input);
    assert.equal(o.totals.subtotal, simple!.price);
  });
  await t("rejects an empty cart, bad quantity and unknown product", async () => {
    await rejects(() => createOrder(base([])), /empty/i);
    await rejects(() => createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 0 }])), /Quantity/);
    await rejects(() => createOrder(base([{ productId: "nope", options: {}, removed: [], qty: 1 }])), /no longer on the menu/);
  });
  await t("delivery needs an address; delivery fee and zone are applied", async () => {
    await rejects(() => createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }], { fulfilment: { type: "delivery" } })), /address/i);
    const s = await getSettings();
    s.fulfilment.delivery.zones = [{ id: "lekki", name: "Lekki Phase 1", fee: 1500 }];
    await saveSettings(s);
    await rejects(() => createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }], { fulfilment: { type: "delivery", address: "12 Admiralty Way" } })), /area/i);
    const o = await createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }], { fulfilment: { type: "delivery", address: "12 Admiralty Way", zoneId: "lekki" } }));
    assert.equal(o.totals.deliveryFee, 1500);
    assert.equal(o.totals.total, simple!.price + 1500);
    s.fulfilment.delivery.zones = []; await saveSettings(s);
  });

  console.log("Availability sync");
  await t("switching an essential ingredient off hides the dish and blocks the order", async () => {
    const ing = withIng!.ingredients!.find((i) => i.essential)!.ingredientId;
    await setIngredientStatus(ing, "out_of_stock");
    const m = await getMenuPayload();
    assert.notEqual(m.products.find((p) => p.id === withIng!.id)!.status, "available");
    await rejects(() => createOrder(base([{ productId: withIng!.id, options: {}, removed: [], qty: 1 }])), /out of stock|unavailable/);
    await setIngredientStatus(ing, "available");
    const o = await createOrder(base([{ productId: withIng!.id, options: {}, removed: [], qty: 1 }]));
    assert.equal(o.status, "pending");
  });
  await t("tracked stock is reserved atomically, can't oversell, and is restored on reject", async () => {
    const p = (await getProduct(simple!.id))!;
    await saveProduct({ ...p, trackStock: true }, 2);
    const o1 = await createOrder(base([{ productId: p.id, options: {}, removed: [], qty: 2 }]));
    await rejects(() => createOrder(base([{ productId: p.id, options: {}, removed: [], qty: 1 }])), /unavailable|out of stock|enough/i);
    await transitionOrder(o1.id, "rejected", owner, { note: "test" });
    const o2 = await createOrder(base([{ productId: p.id, options: {}, removed: [], qty: 2 }]));
    assert.equal(o2.status, "pending");
    await saveProduct({ ...p, trackStock: false }, null);
  });

  console.log("Workflow");
  await t("payment gate: cannot start preparing until payment is marked received", async () => {
    let o = await transitionOrder(first.id, "confirmed", owner);
    assert.equal(o.status, "confirmed");
    await rejects(() => transitionOrder(first.id, "processing", owner), /Payment hasn't been marked/);
    o = await markPayment(first.id, "paid", owner);
    assert.equal(o.payment.status, "paid");
    o = await transitionOrder(first.id, "processing", owner);
    o = await transitionOrder(first.id, "ready", owner);
    await rejects(() => transitionOrder(first.id, "dispatched", owner), /can't move/);
    o = await transitionOrder(first.id, "awaiting_pickup", owner);
    o = await transitionOrder(first.id, "completed", owner);
    assert.equal(o.status, "completed");
    assert.equal(o.history.length, 6);
  });
  await t("invalid transitions are refused", async () => {
    await rejects(() => transitionOrder(first.id, "pending", owner), /can't move/);
  });
  await t("rejecting a paid order flags a refund, which staff then record", async () => {
    const o = await createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }]));
    await markPayment(o.id, "paid", owner);
    const r = await transitionOrder(o.id, "rejected", owner, { note: "sold out" });
    assert.equal(r.payment.status, "refund_due");
    const d = await markPayment(o.id, "refunded", owner);
    assert.equal(d.payment.status, "refunded");
  });
  await t("kitchen staff cannot confirm, cancel or take payment", async () => {
    const o = await createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }]));
    await rejects(() => transitionOrder(o.id, "confirmed", kitchen), /permission/);
    await rejects(() => markPayment(o.id, "paid", kitchen), /permission/);
  });
  await t("kitchen view hides the customer's phone and address; customer view hides staff notes", async () => {
    const o = await createOrder(base([{ productId: simple!.id, options: {}, removed: [], qty: 1 }], { fulfilment: { type: "delivery", address: "5 Secret Street" } }));
    await addStaffNote(o.id, "VIP", owner);
    const full = (await getOrder(o.id))!;
    const k = staffView(full, kitchen);
    assert.equal(k.customer.phone, "hidden");
    assert.ok(!JSON.stringify(k).includes("5 Secret Street"));
    const c = customerView(full, await getSettings()) as unknown as Record<string, unknown>;
    assert.ok(!("staffNotes" in c));
    assert.equal(c.whatsappNumber, "2349046146129");
  });
  await t("pricing helper matches server for options", () => {
    const p = SEED_PRODUCTS.find((x) => x.optionGroups?.length && x.optionGroups[0].choices.some((c) => c.priceDelta > 0))!;
    const g = p.optionGroups![0]; const c = g.choices.find((x) => x.priceDelta > 0)!;
    const base0 = unitPrice(p, { variantId: p.variants?.[0]?.id, options: {} });
    assert.equal(unitPrice(p, { variantId: p.variants?.[0]?.id, options: { [g.id]: [c.id] } }), base0 + c.priceDelta);
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
