import { loadSettings } from "@/lib/site";
export const metadata = { title: "FAQ" };
export default async function Page() {
  const s = await loadSettings();
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: s.content.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  return (
    <div className="container-x max-w-3xl py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <h1 className="font-display text-6xl font-bold uppercase">FAQ</h1>
      <div className="mt-8 space-y-3">{s.content.faq.map((f) => (
        <details key={f.q} className="glass rounded-2xl p-5"><summary className="cursor-pointer font-semibold">{f.q}</summary><p className="mt-3 text-cream/75">{f.a}</p></details>
      ))}</div>
    </div>
  );
}
