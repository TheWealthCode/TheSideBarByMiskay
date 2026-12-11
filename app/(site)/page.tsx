import Link from "next/link";
import BurgerScroll from "@/components/customer/BurgerScroll";
import LocationMap from "@/components/customer/LocationMap";
import { naira } from "@/lib/format";
import { loadSettings } from "@/lib/site";
import { waLink } from "@/lib/whatsapp";

export default async function Home() {
  const s = await loadSettings();
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgb(var(--accent)/0.18),transparent)]" />
        <div className="container-x py-20 text-center sm:py-28">
          <p className="label text-sage">Lekki Phase 1 · Lagos</p>
          <h1 className="mx-auto mt-4 max-w-4xl font-display text-6xl font-bold uppercase leading-[0.95] sm:text-8xl">{s.content.heroTitle}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-cream/75">{s.content.heroSubtitle}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/menu" className="btn btn-primary px-7 py-3 text-base">Order now</Link>
            <Link href="/brunch" className="btn btn-ghost px-7 py-3 text-base">Brunch &amp; cocktails</Link>
          </div>
          <p className="mt-5 text-sm text-cream/55">Pickup or delivery · pay securely on WhatsApp</p>
        </div>
      </section>

      <BurgerScroll whatsapp={s.business.whatsapp} businessName={s.business.name} />

      <section className="container-x py-20">
        <h2 className="font-display text-5xl font-semibold uppercase">How ordering works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {[
            ["Choose", "Browse the menu — anything we've run out of is switched off automatically."],
            ["Check out", "Pick delivery or pickup and send your order."],
            ["Pay on WhatsApp", "We message you the payment details for your exact total."],
            ["Enjoy", "Track your order live while the kitchen prepares it."],
          ].map(([t, d], i) => (
            <li key={t} className="glass rounded-2xl p-5">
              <span className="font-display text-4xl text-sage">0{i + 1}</span>
              <h3 className="mt-2 text-lg font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-cream/70">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {s.packages.length > 0 && (
        <section className="container-x pb-20">
          <h2 className="font-display text-5xl font-semibold uppercase">Packages</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {s.packages.map((p) => (
              <article key={p.id} className="glass rounded-3xl p-7">
                <p className="label text-sage">{p.when}</p>
                <h3 className="mt-1 font-display text-4xl font-semibold uppercase">{p.name}</h3>
                <p className="mt-1 text-2xl">{naira(p.price)} <span className="text-sm text-cream/60">{p.priceNote}</span></p>
                <p className="mt-3 text-sm text-cream/70">{p.description}</p>
                <a className="btn btn-primary mt-5" target="_blank" rel="noopener noreferrer" href={waLink(s.business.whatsapp, `Hello, I'd like to book the ${p.name} (${p.when}).`)}>Book on WhatsApp</a>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="container-x pb-4">
        <h2 className="mb-8 font-display text-5xl font-semibold uppercase">Find us</h2>
        <LocationMap settings={s} />
      </section>
    </>
  );
}
