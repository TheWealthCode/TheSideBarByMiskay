// Order engine: validation, atomic stock reservation, duplicate-submission protection, status workflow.
import { buildProductView, ingredientNameMap } from "./availability";
import { ApiError } from "./errors";
import { lagosDateKey, normalizePhone } from "./format";
import { isOpenAt, openStatus } from "./hours";
import { unitPrice } from "./pricing";
import { db, K } from "./redis";
import {
  audit,
  getCoupon,
  getIngredientStatuses,
  getProductStatuses,
  getSettings,
  getStockMap,
  listIngredients,
  listProducts,
  pushNotification,
} from "./store";
import type {
  Actor,
  CheckoutInput,
  CustomerOrderView,
  Order,
  OrderLine,
  OrderStatus,
  PaymentStatus,
  Settings,
} from "./types";
import { ACTIVE_STATUSES } from "./types";

// ───────────── Lua scripts (atomic) ─────────────
// Reserve stock for several products at once: all-or-nothing. Returns 0 on success, or the 1-based index of the first short key.
const LUA_RESERVE = `
for i=1,#KEYS do
  local cur = tonumber(redis.call('GET', KEYS[i]) or '0')
  if cur < tonumber(ARGV[i]) then return i end
end
for i=1,#KEYS do redis.call('DECRBY', KEYS[i], ARGV[i]) end
return 0`;

// Compare-and-set an order by version, and move it between status indexes in the same step.
// Returns 1 = saved, 0 = version conflict (someone else changed it first), -1 = order missing.
const LUA_CAS = `
local cur = redis.call('GET', KEYS[1])
if not cur then return -1 end
local o = cjson.decode(cur)
if tonumber(o.version) ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
if ARGV[4] ~= ARGV[5] then
  redis.call('ZREM', KEYS[2], ARGV[3])
  redis.call('ZADD', KEYS[3], ARGV[6], ARGV[3])
end
return 1`;

export const LUA_SCRIPTS = { LUA_RESERVE, LUA_CAS };

// ───────────── Status workflow ─────────────
const FLOW: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready", "cancelled"],
  ready: ["dispatched", "awaiting_pickup", "cancelled"],
  dispatched: ["completed"],
  awaiting_pickup: ["completed"],
  completed: [],
  rejected: [],
  cancelled: [],
};

export function allowedNext(order: Pick<Order, "status" | "fulfilment">): OrderStatus[] {
  return FLOW[order.status].filter((s) => {
    if (s === "dispatched") return order.fulfilment.type === "delivery";
    if (s === "awaiting_pickup") return order.fulfilment.type === "pickup";
    return true;
  });
}

const NEEDS: Record<OrderStatus, string | null> = {
  pending: null,
  confirmed: "orders.confirm",
  rejected: "orders.confirm",
  processing: "orders.prepare",
  ready: "orders.prepare",
  dispatched: "orders.fulfil",
  awaiting_pickup: "orders.fulfil",
  completed: "orders.fulfil",
  cancelled: "orders.cancel",
};

export const can = (actor: Actor, perm: string) => actor.isOwner || actor.perms.has(perm);

/** Which next statuses this actor may actually apply (used by the staff UI to show only valid buttons). */
export function allowedFor(order: Pick<Order, "status" | "fulfilment">, actor: Actor): OrderStatus[] {
  return allowedNext(order).filter((s) => {
    const need = NEEDS[s];
    return !need || can(actor, need);
  });
}

// ───────────── Reads ─────────────
export async function getOrder(id: string): Promise<Order | null> {
  return (await db().get<Order>(K.order(id))) ?? null;
}

export async function listOrders(opts: { statuses?: OrderStatus[]; q?: string; from?: number; to?: number; limit?: number; userId?: string } = {}): Promise<Order[]> {
  const r = db();
  const limit = Math.min(opts.limit ?? 100, 500);
  const max = opts.to ?? "+inf";
  const min = opts.from ?? "-inf";
  let ids: string[] = [];
  if (opts.userId) {
    ids = (await r.zrange(K.ordersUser(opts.userId), 0, limit - 1, { rev: true })) as string[];
  } else if (opts.statuses?.length) {
    const lists = await Promise.all(
      opts.statuses.map((s) => r.zrange(K.ordersStatus(s), max as number, min as number, { byScore: true, rev: true, offset: 0, count: limit })),
    );
    ids = Array.from(new Set((lists as string[][]).flat()));
  } else {
    ids = (await r.zrange(K.ordersAll, max as number, min as number, { byScore: true, rev: true, offset: 0, count: limit })) as string[];
  }
  if (!ids.length) return [];
  const rows = await r.mget<(Order | null)[]>(...ids.map((id) => K.order(String(id))));
  let orders = rows.filter((o): o is Order => !!o).sort((a, b) => b.createdAt - a.createdAt);
  if (opts.q?.trim()) {
    const q = opts.q.trim().toLowerCase();
    const qd = q.replace(/\D/g, "");
    orders = orders.filter(
      (o) => o.id.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q) || (qd.length >= 4 && normalizePhone(o.customer.phone).includes(qd)),
    );
  }
  return orders.slice(0, limit);
}

export async function listActiveOrders(): Promise<Order[]> {
  return listOrders({ statuses: ACTIVE_STATUSES, limit: 200 });
}

// ───────────── Views ─────────────
export function customerView(o: Order, settings: Settings): CustomerOrderView {
  const { staffNotes: _n, version: _v, ...rest } = o;
  void _n;
  void _v;
  return { ...rest, whatsappNumber: settings.business.whatsapp };
}

/** Kitchen-type staff don't need the customer's contact details or home address. */
export function staffView(o: Order, actor: Actor): Order {
  const privileged = can(actor, "orders.confirm") || can(actor, "orders.fulfil") || can(actor, "payments.manage");
  if (privileged) return o;
  return {
    ...o,
    customer: { name: o.customer.name.split(" ")[0], phone: "hidden" },
    fulfilment: o.fulfilment.type === "delivery" ? { ...o.fulfilment, address: "Hidden for your role", area: undefined, landmark: undefined } : o.fulfilment,
  };
}

// ───────────── Create ─────────────
function makeId(counter: number, ts: number) {
  const day = lagosDateKey(ts).slice(2); // yymmdd
  return `SB-${day}-${String(counter).padStart(3, "0")}`;
}

export async function createOrder(input: CheckoutInput, userId?: string): Promise<Order> {
  const r = db();
  const settings = await getSettings();
  const open = openStatus(settings);
  if (!open.isOpen) throw new ApiError(409, open.message || "We're not taking orders right now.");

  // Duplicate-submission protection: same idempotency key => same order.
  const idemKey = K.idem(input.idempotencyKey);
  const claimed = await r.set(idemKey, "pending", { nx: true, ex: 600 });
  if (!claimed) {
    const v = await r.get<string>(idemKey);
    if (v && v !== "pending") {
      const existing = await getOrder(String(v));
      if (existing) return existing;
    }
    throw new ApiError(409, "Your order is already being processed. Please wait a moment.");
  }

  let reserved: { key: string; qty: number }[] = [];
  let couponUsedKey: string | null = null;
  try {
    const now = Date.now();
    const [products, ingredients, pStatus, iStatus] = await Promise.all([listProducts(), listIngredients(), getProductStatuses(), getIngredientStatuses()]);
    const stock = await getStockMap(products);
    const names = ingredientNameMap(ingredients);
    const byId = Object.fromEntries(products.map((p) => [p.id, p]));

    if (!input.items.length) throw new ApiError(400, "Your cart is empty.");
    if (input.items.length > 40) throw new ApiError(400, "Too many items in one order.");

    const lines: OrderLine[] = [];
    const wanted: Record<string, number> = {};
    for (const sel of input.items) {
      const p = byId[sel.productId];
      if (!p || !p.visible || !p.orderable) throw new ApiError(409, "One of the items in your cart is no longer on the menu.", { productId: sel.productId });
      const view = buildProductView(p, pStatus, iStatus, names, stock, settings.ordering.essentialRule);
      if (view.status !== "available") {
        throw new ApiError(409, `${p.name} is ${view.status === "out_of_stock" ? "out of stock" : "unavailable"} right now. Please remove it from your cart.`, { productId: p.id, code: "unavailable" });
      }
      const qty = Math.floor(sel.qty);
      if (!(qty >= 1) || qty > settings.ordering.maxQtyPerLine) throw new ApiError(400, `Quantity for ${p.name} must be between 1 and ${settings.ordering.maxQtyPerLine}.`);

      let variantName: string | undefined;
      let variantId: string | undefined;
      if (p.variants?.length) {
        const v = p.variants.find((x) => x.id === sel.variantId);
        if (!v) throw new ApiError(400, `Please choose an option for ${p.name}.`);
        if (view.variantStatus[v.id]) throw new ApiError(409, `${p.name} (${v.name}) is unavailable right now.`, { productId: p.id, code: "unavailable" });
        variantName = v.name;
        variantId = v.id;
      }

      const options: OrderLine["options"] = [];
      const groupIds = new Set((p.optionGroups ?? []).map((g) => g.id));
      for (const gid of Object.keys(sel.options ?? {})) {
        if (!groupIds.has(gid) && (sel.options[gid] ?? []).length) throw new ApiError(400, `Invalid option for ${p.name}.`);
      }
      for (const g of p.optionGroups ?? []) {
        const chosen = Array.from(new Set(sel.options?.[g.id] ?? []));
        if (g.required && chosen.length < 1) throw new ApiError(400, `Please choose ${g.name.toLowerCase()} for ${p.name}.`);
        if (chosen.length > g.max) throw new ApiError(400, `Too many choices for ${g.name} on ${p.name}.`);
        for (const cid of chosen) {
          const c = g.choices.find((x) => x.id === cid);
          if (!c) throw new ApiError(400, `Invalid choice for ${p.name}.`);
          if (view.choiceStatus[`${g.id}:${c.id}`]) {
            throw new ApiError(409, `${c.name} is not available today. Please choose something else for ${p.name}.`, { productId: p.id, code: "choice_unavailable" });
          }
          options.push({ group: g.name, choice: c.name, priceDelta: c.priceDelta });
        }
      }

      const removed: string[] = [];
      for (const iid of sel.removed ?? []) {
        const pi = p.ingredients?.find((x) => x.ingredientId === iid);
        if (!pi || !pi.removable) throw new ApiError(400, `${names[iid] ?? iid} can't be removed from ${p.name}.`);
        removed.push(names[iid] ?? iid);
      }

      const up = unitPrice(p, { variantId, options: sel.options ?? {} });
      lines.push({
        productId: p.id,
        name: p.name,
        variantName,
        unitPrice: up,
        qty,
        options,
        removed,
        note: sel.note?.trim().slice(0, 200) || undefined,
        lineTotal: up * qty,
        tracked: p.trackStock ? true : undefined,
      });
      if (p.trackStock) wanted[p.id] = (wanted[p.id] ?? 0) + qty;
    }

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

    // Fulfilment
    const f = input.fulfilment;
    let deliveryFee = 0;
    let fulfilment: Order["fulfilment"];
    if (f.type === "delivery") {
      const d = settings.fulfilment.delivery;
      if (!d.enabled) throw new ApiError(400, "Delivery isn't available right now. Please choose pickup.");
      if (!f.address || f.address.trim().length < 5) throw new ApiError(400, "Please enter your delivery address.");
      if (subtotal < d.minOrder) throw new ApiError(400, `The minimum order for delivery is ₦${d.minOrder.toLocaleString("en-NG")}.`);
      let zoneName: string | undefined;
      let zoneId: string | undefined;
      let fee = d.fee;
      if (d.zones.length) {
        const z = d.zones.find((x) => x.id === f.zoneId);
        if (!z) throw new ApiError(400, "Please choose your delivery area.");
        fee = z.fee;
        zoneName = z.name;
        zoneId = z.id;
      }
      deliveryFee = d.freeAbove != null && subtotal >= d.freeAbove ? 0 : fee;
      fulfilment = {
        type: "delivery",
        address: f.address.trim().slice(0, 250),
        area: f.area?.trim().slice(0, 100),
        landmark: f.landmark?.trim().slice(0, 150),
        zoneId,
        zoneName,
        pickupTime: null,
        estimate: d.estimate,
      };
    } else {
      const p = settings.fulfilment.pickup;
      if (!p.enabled) throw new ApiError(400, "Pickup isn't available right now. Please choose delivery.");
      let pickupTime: string | null = null;
      if (f.pickupTime && p.scheduling) {
        const ts = Date.parse(f.pickupTime);
        if (Number.isNaN(ts)) throw new ApiError(400, "That pickup time isn't valid.");
        if (ts < now + p.prepMinutes * 60000 - 60000) throw new ApiError(400, `Pickup needs at least ${p.prepMinutes} minutes to prepare. Please choose a later time.`);
        if (ts > now + 3 * 86400000) throw new ApiError(400, "Please choose a pickup time within the next 3 days.");
        if (settings.hours.verified && settings.hours.enforce && !isOpenAt(settings, ts)) throw new ApiError(400, "We're closed at that time. Please choose another.");
        pickupTime = new Date(ts).toISOString();
      }
      fulfilment = {
        type: "pickup",
        pickupTime,
        estimate: pickupTime ? "At your chosen time" : `Ready in about ${p.prepMinutes} minutes`,
        instructions: p.instructions,
      };
    }

    // Coupon (read-only validation here; usage counted after stock is reserved)
    let discount = 0;
    let couponCode: string | undefined;
    if (input.couponCode?.trim()) {
      const c = await getCoupon(input.couponCode);
      if (!c || !c.active) throw new ApiError(400, "That coupon code isn't valid.");
      if (c.expiresAt && c.expiresAt < now) throw new ApiError(400, "That coupon has expired.");
      if (subtotal < c.minOrder) throw new ApiError(400, `This coupon needs a minimum order of ₦${c.minOrder.toLocaleString("en-NG")}.`);
      if (c.usageLimit != null) {
        const used = Number((await r.get(K.couponUsed(c.code))) ?? 0);
        if (used >= c.usageLimit) throw new ApiError(400, "That coupon has been fully used.");
      }
      discount = c.type === "percent" ? Math.round((subtotal * Math.min(c.value, 100)) / 100) : Math.min(c.value, subtotal);
      couponCode = c.code;
      if (c.usageLimit != null) couponUsedKey = K.couponUsed(c.code);
    }
    const total = subtotal - discount + deliveryFee;

    // Atomic stock reservation for tracked products (prevents overselling)
    const ids = Object.keys(wanted);
    if (ids.length) {
      const keys = ids.map((id) => K.stock(id));
      const args = ids.map((id) => wanted[id]);
      const res = (await r.eval(LUA_RESERVE, keys, args)) as number;
      if (res !== 0) {
        const short = byId[ids[res - 1]];
        throw new ApiError(409, `Sorry, we don't have enough ${short?.name ?? "stock"} left for your order.`, { productId: short?.id, code: "stock" });
      }
      reserved = ids.map((id) => ({ key: K.stock(id), qty: wanted[id] }));
    }
    if (couponUsedKey) {
      const c = await getCoupon(couponCode!);
      const n = (await r.incr(couponUsedKey)) as number;
      if (c?.usageLimit != null && n > c.usageLimit) {
        await r.decr(couponUsedKey);
        couponUsedKey = null;
        throw new ApiError(400, "That coupon has been fully used.");
      }
    }

    const counter = (await r.incr(K.orderCounter(lagosDateKey(now)))) as number;
    if (counter === 1) await r.expire(K.orderCounter(lagosDateKey(now)), 3 * 86400);
    const id = makeId(counter, now);

    const order: Order = {
      id,
      version: 1,
      createdAt: now,
      updatedAt: now,
      status: "pending",
      customer: {
        name: input.customer.name.trim().slice(0, 80),
        phone: normalizePhone(input.customer.phone),
        email: input.customer.email?.trim().toLowerCase() || undefined,
        userId,
      },
      fulfilment,
      items: lines,
      totals: { subtotal, deliveryFee, discount, total, couponCode },
      notes: input.notes?.trim().slice(0, 500) || undefined,
      payment: { method: "whatsapp", status: "unpaid" },
      history: [{ status: "pending", at: now, by: "customer" }],
      staffNotes: [],
    };

    const tx = r.multi();
    tx.set(K.order(id), order);
    tx.zadd(K.ordersAll, { score: now, member: id });
    tx.zadd(K.ordersStatus("pending"), { score: now, member: id });
    if (userId) tx.zadd(K.ordersUser(userId), { score: now, member: id });
    await tx.exec();

    await r.set(idemKey, id, { ex: 86400 });
    // The order is saved; a failed notification must never undo it.
    try {
      await pushNotification("both", {
        kind: "order",
        title: `New order ${id}`,
        body: `${order.customer.name} · ${fulfilment.type} · ₦${total.toLocaleString("en-NG")}`,
      });
    } catch (err) {
      console.error("notification failed", err);
    }
    return order;
  } catch (e) {
    // release anything reserved and let the customer retry with the same key
    for (const x of reserved) await r.incrby(x.key, x.qty);
    if (couponUsedKey) await r.decr(couponUsedKey);
    await r.del(idemKey);
    throw e;
  }
}

// ───────────── Updates (compare-and-set) ─────────────
async function casSave(prev: Order, next: Order) {
  next.version = prev.version + 1;
  next.updatedAt = Date.now();
  const res = (await db().eval(
    LUA_CAS,
    [K.order(prev.id), K.ordersStatus(prev.status), K.ordersStatus(next.status)],
    [prev.version, JSON.stringify(next), prev.id, prev.status, next.status, prev.createdAt],
  )) as number;
  if (res === -1) throw new ApiError(404, "Order not found.");
  if (res === 0) throw new ApiError(409, "Someone else just updated this order. Refreshing…", { code: "conflict" });
  return next;
}

export async function transitionOrder(id: string, to: OrderStatus, actor: Actor, opts: { note?: string } = {}): Promise<Order> {
  const prev = await getOrder(id);
  if (!prev) throw new ApiError(404, "Order not found.");
  if (!allowedNext(prev).includes(to)) {
    throw new ApiError(409, `This order is ${prev.status.replace("_", " ")} and can't move to ${to.replace("_", " ")}.`, { code: "bad_transition" });
  }
  const need = NEEDS[to];
  if (need && !can(actor, need)) throw new ApiError(403, "You don't have permission to do that.");
  const settings = await getSettings();
  if (to === "processing" && settings.ordering.requirePaymentBeforeProcessing && prev.payment.status !== "paid") {
    throw new ApiError(409, "Payment hasn't been marked as received yet. Confirm payment on WhatsApp, then mark it paid.", { code: "payment_required" });
  }
  const now = Date.now();
  const next: Order = JSON.parse(JSON.stringify(prev));
  next.status = to;
  next.history.push({ status: to, at: now, by: actor.name, note: opts.note?.trim() || undefined });
  if (to === "rejected") next.rejectionReason = opts.note?.trim() || undefined;
  let refundNow = false;
  if (to === "rejected" || to === "cancelled") {
    if (prev.payment.status === "paid") {
      next.payment.status = "refund_due";
      refundNow = true;
    } else if (prev.payment.status === "unpaid") {
      next.payment.status = "void";
    }
  }
  const saved = await casSave(prev, next);

  if (to === "rejected" || to === "cancelled") {
    const r = db();
    for (const l of prev.items) if (l.tracked) await r.incrby(K.stock(l.productId), l.qty);
  }
  await audit(actor, `order.${to}`, id, { note: opts.note });
  if (refundNow) {
    await pushNotification("both", { kind: "order", title: `Refund due: ${id}`, body: `₦${prev.totals.total.toLocaleString("en-NG")} to ${prev.customer.name}` });
  } else if (to === "cancelled" || to === "rejected") {
    await pushNotification("admin", { kind: "order", title: `Order ${id} ${to}`, body: `By ${actor.name}` });
  }
  return saved;
}

export async function addStaffNote(id: string, text: string, actor: Actor): Promise<Order> {
  const prev = await getOrder(id);
  if (!prev) throw new ApiError(404, "Order not found.");
  const next: Order = JSON.parse(JSON.stringify(prev));
  next.staffNotes.push({ at: Date.now(), by: actor.name, text: text.trim().slice(0, 500) });
  const saved = await casSave(prev, next);
  await audit(actor, "order.note", id);
  return saved;
}

export async function markPayment(id: string, action: "paid" | "refunded", actor: Actor, note?: string): Promise<Order> {
  if (!can(actor, "payments.manage")) throw new ApiError(403, "You don't have permission to manage payments.");
  const prev = await getOrder(id);
  if (!prev) throw new ApiError(404, "Order not found.");
  const next: Order = JSON.parse(JSON.stringify(prev));
  const now = Date.now();
  if (action === "paid") {
    if (prev.payment.status !== "unpaid") throw new ApiError(409, "This order isn't awaiting payment.");
    if (prev.status === "rejected" || prev.status === "cancelled") throw new ApiError(409, "This order was rejected or cancelled.");
    next.payment = { ...prev.payment, status: "paid", paidAt: now, markedBy: actor.name, note: note?.trim() || undefined };
  } else {
    if (prev.payment.status !== "refund_due") throw new ApiError(409, "No refund is due on this order.");
    next.payment = { ...prev.payment, status: "refunded", markedBy: actor.name, note: note?.trim() || prev.payment.note };
  }
  const saved = await casSave(prev, next);
  await audit(actor, `payment.${action}`, id, { note });
  if (action === "paid") {
    await pushNotification("both", { kind: "order", title: `Payment received: ${id}`, body: `Marked paid by ${actor.name}` });
  }
  return saved;
}

export type { PaymentStatus };
