"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "./client";
import { lineKey } from "./pricing";
import type { LineSelection } from "./types";

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  variantId?: string;
  variantName?: string;
  options: Record<string, string[]>;
  /** human labels, e.g. "Egg style: Fried" */
  optionLabels: string[];
  removed: string[];
  removedLabels: string[];
  qty: number;
  unitPrice: number;
  note?: string;
}

interface CartApi {
  items: CartItem[];
  ready: boolean;
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, "key">) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  selections: () => LineSelection[];
}

const Ctx = createContext<CartApi | null>(null);
const STORE = "sb_cart_v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const signedIn = useRef(false);

  // load from localStorage, then merge the saved server cart if the customer is signed in
  useEffect(() => {
    let local: CartItem[] = [];
    try {
      local = JSON.parse(localStorage.getItem(STORE) || "[]");
    } catch {
      /* ignore */
    }
    setItems(local);
    setReady(true);
    api<{ account: unknown }>("/api/auth/customer/me")
      .then(async (r) => {
        if (!r.account) return;
        signedIn.current = true;
        const server = await api<{ items: CartItem[] }>("/api/account/cart");
        if (server.items?.length) {
          setItems((cur) => {
            const map = new Map<string, CartItem>();
            for (const i of [...server.items, ...cur]) map.set(i.key, i);
            return Array.from(map.values());
          });
        }
      })
      .catch(() => undefined);
  }, []);

  // persist
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(items));
    } catch {
      /* ignore */
    }
    if (signedIn.current) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => api("/api/account/cart", { method: "PUT", body: { items } }).catch(() => undefined), 800);
    }
  }, [items, ready]);

  const add = useCallback((item: Omit<CartItem, "key">) => {
    const key = lineKey({ productId: item.productId, variantId: item.variantId, options: item.options, removed: item.removed, qty: item.qty, note: item.note });
    setItems((cur) => {
      const found = cur.find((i) => i.key === key);
      if (found) return cur.map((i) => (i.key === key ? { ...i, qty: Math.min(50, i.qty + item.qty) } : i));
      return [...cur, { ...item, key }];
    });
  }, []);
  const setQty = useCallback((key: string, qty: number) => setItems((cur) => (qty <= 0 ? cur.filter((i) => i.key !== key) : cur.map((i) => (i.key === key ? { ...i, qty: Math.min(50, qty) } : i)))), []);
  const remove = useCallback((key: string) => setItems((cur) => cur.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartApi>(
    () => ({
      items,
      ready,
      count: items.reduce((s, i) => s + i.qty, 0),
      subtotal: items.reduce((s, i) => s + i.qty * i.unitPrice, 0),
      add,
      setQty,
      remove,
      clear,
      selections: () => items.map((i) => ({ productId: i.productId, variantId: i.variantId, options: i.options, removed: i.removed, qty: i.qty, note: i.note })),
    }),
    [items, ready, add, setQty, remove, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside <CartProvider>");
  return c;
}
