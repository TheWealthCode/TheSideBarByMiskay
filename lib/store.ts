// Data access layer. Everything persists in Redis.
import { randomBytes } from "node:crypto";
import { ApiError } from "./errors";
import { db, K } from "./redis";
import {
  SEED_CATEGORIES,
  SEED_INGREDIENTS,
  SEED_PRODUCTS,
  defaultSettings,
} from "./seed";
import type {
  Account,
  Actor,
  Availability,
  AuditEntry,
  Category,
  ContactMessage,
  Coupon,
  Ingredient,
  Notification,
  Product,
  Realm,
  Settings,
} from "./types";

export const newId = (prefix: string) => `${prefix}_${randomBytes(8).toString("hex")}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ───────────── Seeding ─────────────
let seededInProcess = false;

export async function ensureSeed(): Promise<void> {
  if (seededInProcess) return;
  const r = db();
  if (await r.get(K.seeded)) {
    seededInProcess = true;
    return;
  }
  const got = await r.set("sb:seed:lock", "1", { nx: true, ex: 60 });
  if (!got) {
    for (let i = 0; i < 20; i++) {
      await sleep(500);
      if (await r.get(K.seeded)) {
        seededInProcess = true;
        return;
      }
    }
  }
  const toHash = <T extends { id: string }>(list: T[]) => Object.fromEntries(list.map((x) => [x.id, x]));
  await r.hset(K.categories, toHash(SEED_CATEGORIES));
  await r.hset(K.ingredients, toHash(SEED_INGREDIENTS));
  // products in chunks so a single request stays small
  for (let i = 0; i < SEED_PRODUCTS.length; i += 40) {
    await r.hset(K.products, toHash(SEED_PRODUCTS.slice(i, i + 40)));
  }
  await r.set(K.settings, defaultSettings(), { nx: true });
  await r.set(K.seeded, new Date().toISOString());
  seededInProcess = true;
}

/** Test helper */
export function resetSeedFlag() {
  seededInProcess = false;
}

// ───────────── Settings ─────────────
function isPlain(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function deepMerge<T>(base: T, over: unknown): T {
  if (!isPlain(base) || !isPlain(over)) return (over === undefined ? base : (over as T)) as T;
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(over)) {
    const b = (base as Record<string, unknown>)[key];
    out[key] = isPlain(b) ? deepMerge(b, over[key]) : over[key];
  }
  return out as T;
}

export async function getSettings(): Promise<Settings> {
  await ensureSeed();
  const stored = await db().get<Settings>(K.settings);
  return deepMerge(defaultSettings(), stored ?? {});
}

export async function saveSettings(s: Settings): Promise<Settings> {
  await db().set(K.settings, s);
  return s;
}

// ───────────── Catalogue ─────────────
async function hashList<T>(key: string): Promise<T[]> {
  await ensureSeed();
  const h = await db().hgetall<Record<string, T>>(key);
  return h ? Object.values(h) : [];
}

export async function listCategories(): Promise<Category[]> {
  return (await hashList<Category>(K.categories)).sort((a, b) => a.sortOrder - b.sortOrder);
}
export async function listProducts(): Promise<Product[]> {
  return (await hashList<Product>(K.products)).sort((a, b) => a.sortOrder - b.sortOrder);
}
export async function listIngredients(): Promise<Ingredient[]> {
  return (await hashList<Ingredient>(K.ingredients)).sort((a, b) => a.name.localeCompare(b.name));
}
export async function getProduct(id: string): Promise<Product | null> {
  await ensureSeed();
  return (await db().hget<Product>(K.products, id)) ?? null;
}

export async function saveCategory(c: Category) {
  await db().hset(K.categories, { [c.id]: c });
}
export async function deleteCategory(id: string) {
  const products = await listProducts();
  if (products.some((p) => p.categoryId === id)) throw new ApiError(409, "Move or delete the products in this category first.");
  await db().hdel(K.categories, id);
}
export async function saveProduct(p: Product, stock?: number | null) {
  const r = db();
  await r.hset(K.products, { [p.id]: p });
  if (p.trackStock) {
    if (typeof stock === "number") await r.set(K.stock(p.id), Math.max(0, Math.floor(stock)));
    else await r.set(K.stock(p.id), 0, { nx: true });
  }
}
export async function deleteProduct(id: string) {
  const r = db();
  await r.hdel(K.products, id);
  await r.hdel(K.prodStatus, id);
  await r.del(K.stock(id));
}
export async function saveIngredient(i: Ingredient) {
  await db().hset(K.ingredients, { [i.id]: i });
}
export async function deleteIngredient(id: string) {
  const products = await listProducts();
  const used = products.filter((p) => p.ingredients?.some((x) => x.ingredientId === id) || p.optionGroups?.some((g) => g.choices.some((c) => c.ingredientId === id)) || p.variants?.some((v) => v.ingredientId === id));
  if (used.length) throw new ApiError(409, `Used by ${used.length} product(s): remove it from them first (${used.slice(0, 3).map((p) => p.name).join(", ")}…).`);
  const r = db();
  await r.hdel(K.ingredients, id);
  await r.hdel(K.ingStatus, id);
  await r.hdel(K.ingQty, id);
}

// ───────────── Availability (separate hashes so staff toggles never clobber admin edits) ─────────────
export async function getProductStatuses(): Promise<Record<string, Availability>> {
  await ensureSeed();
  return (await db().hgetall<Record<string, Availability>>(K.prodStatus)) ?? {};
}
export async function getIngredientStatuses(): Promise<Record<string, Availability>> {
  await ensureSeed();
  return (await db().hgetall<Record<string, Availability>>(K.ingStatus)) ?? {};
}
export async function getIngredientQty(): Promise<Record<string, number>> {
  const h = (await db().hgetall<Record<string, number>>(K.ingQty)) ?? {};
  return h;
}
export async function setProductStatus(id: string, status: Availability) {
  const r = db();
  if (status === "available") await r.hdel(K.prodStatus, id);
  else await r.hset(K.prodStatus, { [id]: status });
}
export async function setIngredientStatus(id: string, status: Availability) {
  const r = db();
  if (status === "available") await r.hdel(K.ingStatus, id);
  else await r.hset(K.ingStatus, { [id]: status });
}
export async function setIngredientQty(id: string, qty: number) {
  await db().hset(K.ingQty, { [id]: Math.max(0, qty) });
}
export async function getStockMap(products: Product[]): Promise<Record<string, number>> {
  const tracked = products.filter((p) => p.trackStock);
  if (!tracked.length) return {};
  const vals = await db().mget<(number | null)[]>(...tracked.map((p) => K.stock(p.id)));
  const out: Record<string, number> = {};
  tracked.forEach((p, i) => (out[p.id] = Number(vals[i] ?? 0)));
  return out;
}
export async function setStock(id: string, qty: number) {
  await db().set(K.stock(id), Math.max(0, Math.floor(qty)));
}

// ───────────── Accounts (customer / staff / admin) ─────────────
const PREFIX: Record<Realm, string> = { customer: "cu", staff: "st", admin: "ad" };

export async function createAccount(input: Omit<Account, "id" | "createdAt" | "status"> & { status?: Account["status"] }): Promise<Account> {
  const r = db();
  const id = newId(PREFIX[input.realm]);
  const email = input.email.toLowerCase().trim();
  const claimed = await r.set(K.acctEmail(input.realm, email), id, { nx: true });
  if (!claimed) throw new ApiError(409, "An account with this email already exists.");
  const acct: Account = { ...input, email, id, createdAt: Date.now(), status: input.status ?? "active" };
  await r.set(K.acct(acct.realm, id), acct);
  await r.sadd(K.accts(acct.realm), id);
  return acct;
}
export async function getAccount(realm: Realm, id: string): Promise<Account | null> {
  return (await db().get<Account>(K.acct(realm, id))) ?? null;
}
export async function getAccountByEmail(realm: Realm, email: string): Promise<Account | null> {
  const id = await db().get<string>(K.acctEmail(realm, email));
  return id ? getAccount(realm, String(id)) : null;
}
export async function listAccounts(realm: Realm): Promise<Account[]> {
  const ids = (await db().smembers(K.accts(realm))) as string[];
  if (!ids.length) return [];
  const rows = await db().mget<(Account | null)[]>(...ids.map((id) => K.acct(realm, id)));
  return rows.filter((x): x is Account => !!x).sort((a, b) => b.createdAt - a.createdAt);
}
export async function updateAccount(realm: Realm, id: string, patch: Partial<Account>): Promise<Account> {
  const r = db();
  const cur = await getAccount(realm, id);
  if (!cur) throw new ApiError(404, "Account not found.");
  const next: Account = { ...cur, ...patch, id: cur.id, realm: cur.realm };
  if (patch.email && patch.email.toLowerCase().trim() !== cur.email) {
    next.email = patch.email.toLowerCase().trim();
    const claimed = await r.set(K.acctEmail(realm, next.email), id, { nx: true });
    if (!claimed) throw new ApiError(409, "That email is already used by another account.");
    await r.del(K.acctEmail(realm, cur.email));
  }
  await r.set(K.acct(realm, id), next);
  return next;
}
export async function deleteAccount(realm: Realm, id: string) {
  const r = db();
  const cur = await getAccount(realm, id);
  if (!cur) return;
  await r.del(K.acct(realm, id));
  await r.del(K.acctEmail(realm, cur.email));
  await r.srem(K.accts(realm), id);
}
export async function countAccounts(realm: Realm): Promise<number> {
  return (await db().scard(K.accts(realm))) as number;
}
export const publicAccount = (a: Account) => {
  const { passwordHash: _ph, ...rest } = a;
  void _ph;
  return rest;
};

// ───────────── Coupons ─────────────
export async function listCoupons(): Promise<(Coupon & { used: number })[]> {
  const h = (await db().hgetall<Record<string, Coupon>>(K.coupons)) ?? {};
  const list = Object.values(h);
  if (!list.length) return [];
  const used = await db().mget<(number | null)[]>(...list.map((c) => K.couponUsed(c.code)));
  return list.map((c, i) => ({ ...c, used: Number(used[i] ?? 0) }));
}
export async function getCoupon(code: string): Promise<Coupon | null> {
  return (await db().hget<Coupon>(K.coupons, code.toUpperCase().trim())) ?? null;
}
export async function saveCoupon(c: Coupon) {
  await db().hset(K.coupons, { [c.code.toUpperCase().trim()]: { ...c, code: c.code.toUpperCase().trim() } });
}
export async function deleteCoupon(code: string) {
  await db().hdel(K.coupons, code.toUpperCase().trim());
}

// ───────────── Contact messages ─────────────
export async function addMessage(m: Omit<ContactMessage, "id" | "createdAt" | "read">) {
  const msg: ContactMessage = { ...m, id: newId("msg"), createdAt: Date.now(), read: false };
  await db().hset(K.messages, { [msg.id]: msg });
  return msg;
}
export async function listMessages(): Promise<ContactMessage[]> {
  const h = (await db().hgetall<Record<string, ContactMessage>>(K.messages)) ?? {};
  return Object.values(h).sort((a, b) => b.createdAt - a.createdAt);
}
export async function setMessageRead(id: string, read: boolean) {
  const m = await db().hget<ContactMessage>(K.messages, id);
  if (m) await db().hset(K.messages, { [id]: { ...m, read } });
}
export async function deleteMessage(id: string) {
  await db().hdel(K.messages, id);
}

// ───────────── Notifications & audit ─────────────
export async function pushNotification(audience: "staff" | "admin" | "both", n: Omit<Notification, "id" | "at">) {
  const item: Notification = { ...n, id: newId("nt"), at: Date.now() };
  const targets = audience === "both" ? ["staff", "admin"] : [audience];
  const r = db();
  await Promise.all(
    targets.map(async (t) => {
      await r.lpush(K.notif(t), JSON.stringify(item));
      await r.ltrim(K.notif(t), 0, 199);
    }),
  );
}
export async function listNotifications(audience: "staff" | "admin", accountId: string) {
  const r = db();
  const raw = (await r.lrange(K.notif(audience), 0, 49)) as unknown[];
  const items = raw.map((x) => (typeof x === "string" ? (JSON.parse(x) as Notification) : (x as Notification)));
  const seen = Number((await r.get(K.notifSeen(audience, accountId))) ?? 0);
  return { items, unread: items.filter((i) => i.at > seen).length };
}
export async function markNotificationsSeen(audience: "staff" | "admin", accountId: string) {
  await db().set(K.notifSeen(audience, accountId), Date.now());
}

export async function audit(actor: Pick<Actor, "id" | "name" | "realm"> | { id: string; name: string; realm: string }, action: string, target?: string, meta?: Record<string, unknown>) {
  const entry: AuditEntry = { id: newId("au"), at: Date.now(), actorId: actor.id, actorName: actor.name, realm: actor.realm, action, target, meta };
  const r = db();
  await r.lpush(K.audit, JSON.stringify(entry));
  await r.ltrim(K.audit, 0, 4999);
}
export async function listAudit(limit = 200): Promise<AuditEntry[]> {
  const raw = (await db().lrange(K.audit, 0, limit - 1)) as unknown[];
  return raw.map((x) => (typeof x === "string" ? (JSON.parse(x) as AuditEntry) : (x as AuditEntry)));
}

// ───────────── Rate limiting ─────────────
export async function rateLimit(bucket: string, limit: number, windowSec: number) {
  const r = db();
  const key = K.rl(bucket);
  const n = (await r.incr(key)) as number;
  if (n === 1) await r.expire(key, windowSec);
  if (n > limit) throw new ApiError(429, "Too many attempts. Please wait a few minutes and try again.");
}
