import { naira } from "@/lib/format";
import { loadSettings } from "@/lib/site";
import { waLink } from "@/lib/whatsapp";
export const metadata = { title: "Brunch & Cocktail Packages", description: "Sunday brunch and unlimited cocktails at The Side Bar by Miskay, Lekki Phase 1." };
export default async function Page() {
  const s = await loadSettings();
  return (
    <div className="container-x py-12">
      <h1 className="font-display text-6xl font-bold uppercase">Brunch &amp; Cocktails</h1>
      <p className="mt-2 text-cream/70">Packages are booked on WhatsApp so we can confirm your table and numbers.</p>
      <div className="mt-10 space-y-8">
        {s.packages.map((p) => (
          <article key={p.id} className="glass rounded-3xl p-7">
            <p className="label text-sage">{p.when}</p>
            <h2 className="font-display text-5xl font-semibold uppercase">{p.name}</h2>
            <p className="mt-1 text-2xl">{naira(p.price)} <span className="text-sm text-cream/60">{p.priceNote}</span></p>
            <p className="mt-3 text-cream/75">{p.description}</p>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {p.sections.map((sec) => (
                <div key={sec.title}>
                  <h3 className="font-semibold">{sec.title}{sec.pick ? <span className="ml-2 text-sm font-normal text-sage">{sec.pick}</span> : null}</h3>
                  <ul className="mt-2 space-y-1 text-sm text-cream/75">{sec.items.map((i) => <li key={i}>• {i}</li>)}</ul>
                </div>
              ))}
            </div>
            <a className="btn btn-primary mt-6" target="_blank" rel="noopener noreferrer" href={waLink(s.business.whatsapp, `Hello, I'd like to book the ${p.name} (${p.when}).`)}>Book on WhatsApp</a>
          </article>
        ))}
      </div>
    </div>
  );
}
