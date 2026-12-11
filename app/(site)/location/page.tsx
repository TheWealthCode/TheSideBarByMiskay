import LocationMap from "@/components/customer/LocationMap";
import { describeHours } from "@/lib/hours";
import { loadSettings } from "@/lib/site";
export const metadata = { title: "Find us", description: "The Side Bar by Miskay, Lekki Phase 1, Lagos — map, directions and opening hours." };
export default async function Page() {
  const s = await loadSettings();
  const hours = describeHours(s);
  return (
    <div className="container-x py-12">
      <h1 className="mb-8 font-display text-6xl font-bold uppercase">Find us</h1>
      <LocationMap settings={s} />
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="glass rounded-2xl p-6"><h2 className="font-display text-2xl font-semibold uppercase">Opening hours</h2>{hours.length ? <ul className="mt-3 space-y-1 text-cream/80">{hours.map((h) => <li key={h}>{h}</li>)}</ul> : <p className="mt-3 text-cream/70">Please check the latest opening hours with us on WhatsApp.</p>}</div>
        <div className="glass rounded-2xl p-6"><h2 className="font-display text-2xl font-semibold uppercase">Pickup</h2><p className="mt-3 text-cream/80">{s.fulfilment.pickup.instructions}</p></div>
      </div>
    </div>
  );
}
