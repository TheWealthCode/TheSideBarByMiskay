// Redis is the ONLY datastore. Hosted on Upstash (REST API, works on Vercel serverless).
// Env names: UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (or Vercel's KV_REST_API_URL / KV_REST_API_TOKEN).
import type { Redis } from "@upstash/redis";
import { ApiError } from "./errors";

const url = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const redisConfigured = () => Boolean(url() && token());

let client: Redis | null = null;

/** Tests inject an in-memory fake here. */
export function setRedisForTests(r: unknown) {
  client = r as Redis;
}

export function db(): Redis {
  if (client) return client;
  if (!redisConfigured()) {
    throw new ApiError(503, "The database is not configured yet. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Redis: R } = require("@upstash/redis");
  client = new R({ url: url(), token: token(), automaticDeserialization: true }) as Redis;
  return client;
}

export const K = {
  seeded: "sb:seeded",
  settings: "sb:settings",
  categories: "sb:categories",
  products: "sb:products",
  ingredients: "sb:ingredients",
  prodStatus: "sb:avail:product",
  ingStatus: "sb:avail:ingredient",
  ingQty: "sb:ingredient:qty",
  stock: (id: string) => `sb:stock:${id}`,
  coupons: "sb:coupons",
  couponUsed: (code: string) => `sb:coupon:used:${code}`,
  messages: "sb:messages",
  audit: "sb:audit",
  acct: (realm: string, id: string) => `sb:acct:${realm}:${id}`,
  acctEmail: (realm: string, email: string) => `sb:acct:${realm}:email:${email.toLowerCase().trim()}`,
  accts: (realm: string) => `sb:accts:${realm}`,
  session: (realm: string, hash: string) => `sb:sess:${realm}:${hash}`,
  reset: (hash: string) => `sb:reset:${hash}`,
  order: (id: string) => `sb:order:${id}`,
  ordersAll: "sb:orders",
  ordersStatus: (s: string) => `sb:orders:s:${s}`,
  ordersUser: (uid: string) => `sb:orders:user:${uid}`,
  orderCounter: (day: string) => `sb:counter:order:${day}`,
  idem: (key: string) => `sb:idem:${key}`,
  cart: (uid: string) => `sb:cart:${uid}`,
  wishlist: (uid: string) => `sb:wish:${uid}`,
  notif: (audience: string) => `sb:notif:${audience}`,
  notifSeen: (audience: string, id: string) => `sb:notif:seen:${audience}:${id}`,
  rl: (bucket: string) => `sb:rl:${bucket}`,
};
