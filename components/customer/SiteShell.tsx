"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CartProvider, useCart } from "@/lib/cart";
import { ToastProvider } from "@/components/ui/kit";
import SmoothScroll from "./SmoothScroll";
import { waLink } from "@/lib/whatsapp";
import { describeHours } from "@/lib/hours";
import type { Settings } from "@/lib/types";

const NAV = [
  { href: "/menu", label: "Menu" },
  { href: "/brunch", label: "Brunch & Cocktails" },
  { href: "/location", label: "Find us" },
  { href: "/about", label: "About" },
  { href: "/track", label: "Track order" },
];

function CartLink() {
  const { count } = useCart();
  return (
    <Link href="/cart" aria-label={`Cart, ${count} items`} className="btn btn-primary relative">
      Cart
      <span className="rounded-full bg-ink/80 px-2 py-0.5 text-xs text-sage">{count}</span>
    </Link>
  );
}

function Header({ settings }: { settings: Settings }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-ink/80 backdrop-blur-xl">
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Link href="/" className="font-display text-2xl font-bold uppercase tracking-wide">
          {settings.business.name}
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`text-sm transition hover:text-sage ${path?.startsWith(n.href) ? "text-sage" : "text-cream/80"}`}>
              {n.label}
            </Link>
          ))}
          <Link href="/account" className="text-sm text-cream/80 hover:text-sage">Account</Link>
        </nav>
        <div className="flex items-center gap-2">
          <CartLink />
          <button className="btn btn-ghost md:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen((v) => !v)}>
            {open ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Mobile" className="container-x flex flex-col gap-1 pb-4 md:hidden">
          {[...NAV, { href: "/account", label: "Account" }].map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-cream/90 hover:bg-white/10">
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

function Footer({ settings }: { settings: Settings }) {
  const hours = describeHours(settings);
  return (
    <footer className="mt-24 border-t border-white/10 bg-forest/40">
      <div className="container-x grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-display text-3xl font-bold uppercase">{settings.business.name}</p>
          <p className="mt-2 max-w-sm text-sm text-cream/70">{settings.business.tagline}</p>
          <p className="mt-4 text-sm text-cream/70">{settings.location.address}</p>
          <a className="mt-2 inline-block text-sm text-sage hover:underline" href={waLink(settings.business.whatsapp)} target="_blank" rel="noopener noreferrer">
            WhatsApp +{settings.business.whatsapp}
          </a>
          {settings.business.instagram && (
            <a className="ml-4 inline-block text-sm text-sage hover:underline" href={`https://instagram.com/${settings.business.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          )}
        </div>
        <div>
          <p className="label">Explore</p>
          <ul className="space-y-2 text-sm text-cream/80">
            {NAV.map((n) => (
              <li key={n.href}><Link className="hover:text-sage" href={n.href}>{n.label}</Link></li>
            ))}
            <li><Link className="hover:text-sage" href="/faq">FAQ</Link></li>
            <li><Link className="hover:text-sage" href="/contact">Contact</Link></li>
          </ul>
        </div>
        <div>
          <p className="label">Hours</p>
          {hours.length ? (
            <ul className="space-y-1 text-sm text-cream/80">{hours.map((h) => <li key={h}>{h}</li>)}</ul>
          ) : (
            <p className="text-sm text-cream/70">Opening hours are confirmed on WhatsApp.</p>
          )}
          <p className="label mt-6">Legal</p>
          <ul className="space-y-2 text-sm text-cream/80">
            <li><Link className="hover:text-sage" href="/delivery-and-refunds">Delivery &amp; refunds</Link></li>
            <li><Link className="hover:text-sage" href="/privacy">Privacy</Link></li>
            <li><Link className="hover:text-sage" href="/terms">Terms</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-cream/50">© {new Date().getFullYear()} {settings.business.name}. Please drink responsibly — alcohol is for adults 18+.</div>
    </footer>
  );
}

export default function SiteShell({ settings, children }: { settings: Settings; children: ReactNode }) {
  return (
    <ToastProvider>
      <CartProvider>
        <SmoothScroll />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[300] focus:rounded-lg focus:bg-sage focus:px-4 focus:py-2 focus:text-ink">Skip to content</a>
        {settings.content.announcement && <div className="bg-sage px-4 py-2 text-center text-sm font-semibold text-ink">{settings.content.announcement}</div>}
        <Header settings={settings} />
        <main id="main">{children}</main>
        <Footer settings={settings} />
        <a
          href={waLink(settings.business.whatsapp, `Hello ${settings.business.name}, I'd like to ask about...`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-2xl shadow-2xl transition hover:scale-105"
        >
          <span aria-hidden="true">💬</span>
        </a>
      </CartProvider>
    </ToastProvider>
  );
}
