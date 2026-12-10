import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { requireCustomer } from "@/lib/auth";
import { db, K } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signed-in customers' carts are kept in Redis so they follow them across devices. */
export const GET = route(async () => {
  const me = await requireCustomer();
  const cart = (await db().get<unknown[]>(K.cart(me.id))) ?? [];
  return json({ items: cart });
});

export const PUT = route(async (req) => {
  const me = await requireCustomer();
  const { items } = await body(req, z.object({ items: z.array(z.record(z.string(), z.unknown())).max(60) }));
  if (items.length) await db().set(K.cart(me.id), items, { ex: 60 * 86400 });
  else await db().del(K.cart(me.id));
  return json({ ok: true });
});
