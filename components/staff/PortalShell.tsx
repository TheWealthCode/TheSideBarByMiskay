"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ToastProvider, Spinner } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";

export interface Me { id: string; name: string; realm: "staff" | "admin"; role: string; perms: string[]; isOwner: boolean }
const MeCtx = createContext<Me | null>(null);
export const useMe = () => useContext(MeCtx)!;
export const hasPerm = (me: Me, p: string) => me.isOwner || me.perms.includes(p);

export interface NavItem { href: string; label: string; ownerOnly?: boolean }

/** Auth guard + sidebar for the staff and admin portals. */
export default function PortalShell({ realm, title, nav, children }: { realm: "staff" | "admin"; title: string; nav: NavItem[]; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api<{ actor: Me | null }>(`/api/auth/${realm}/me`)
      .then((r) => (r.actor ? setMe(r.actor) : router.replace(`/${realm}/login`)))
      .catch(() => router.replace(`/${realm}/login`));
  }, [realm, router]);

  usePolling(async () => {
    const r = await api<{ unread?: number }>("/api/staff/notifications");
    setUnread(r.unread ?? 0);
  }, 20000, !!me);

  if (!me) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;

  async function logout() {
    await api(`/api/auth/${realm}/logout`, { method: "POST", body: {} });
    router.replace(`/${realm}/login`);
  }
  const items = nav.filter((n) => !n.ownerOnly || me.isOwner);
  return (
    <MeCtx.Provider value={me}>
      <ToastProvider>
        <div className="min-h-screen lg:flex">
          <aside className="border-b border-white/10 bg-forest/60 lg:min-h-screen lg:w-60 lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between p-4">
              <div>
                <p className="font-display text-2xl font-bold uppercase">{title}</p>
                <p className="text-xs text-cream/60">{me.name} · {me.role.replace("_", " ")}</p>
              </div>
              <button className="btn btn-ghost lg:hidden" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? "✕" : "☰"}</button>
            </div>
            <nav aria-label={`${title} navigation`} className={`${open ? "block" : "hidden"} space-y-1 px-3 pb-4 lg:block`}>
              {items.map((n) => {
                const on = n.href === `/${realm}` ? path === n.href : path?.startsWith(n.href);
                return (
                  <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm ${on ? "bg-sage text-ink font-semibold" : "text-cream/80 hover:bg-white/10"}`}>
                    {n.label}
                    {n.href.endsWith("notifications") && unread > 0 && <span className="rounded-full bg-danger px-2 text-xs text-ink">{unread}</span>}
                  </Link>
                );
              })}
              <button onClick={logout} className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-cream/60 hover:bg-white/10">Sign out</button>
            </nav>
          </aside>
          <main id="main" className="min-w-0 flex-1 p-4 sm:p-8">{children}</main>
        </div>
      </ToastProvider>
    </MeCtx.Provider>
  );
}
