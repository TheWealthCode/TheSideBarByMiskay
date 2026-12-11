import { loadSettings } from "@/lib/site";
export const metadata = { title: "About" };
export default async function Page() {
  const s = await loadSettings();
  return (
    <div className="container-x max-w-3xl py-12">
      <h1 className="font-display text-6xl font-bold uppercase">About us</h1>
      <div className="mt-6 space-y-4 text-lg text-cream/80">{s.content.about.map((p, i) => <p key={i}>{p}</p>)}</div>
    </div>
  );
}
