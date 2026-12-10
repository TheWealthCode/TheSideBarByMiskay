import { z } from "zod";
import { body, json, route } from "@/lib/api";
import { requireCustomer } from "@/lib/auth";
import { db, K } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const me = await requireCustomer();
  return json({ ids: (await db().smembers(K.wishlist(me.id))) as string[] });
});

export const POST = route(async (req) => {
  const me = await requireCustomer();
  const { productId, on } = await body(req, z.object({ productId: z.string().min(1).max(80), on: z.boolean() }));
  if (on) await db().sadd(K.wishlist(me.id), productId);
  else await db().srem(K.wishlist(me.id), productId);
  return json({ ids: (await db().smembers(K.wishlist(me.id))) as string[] });
});
