import { naira } from "@/lib/format";
import { loadSettings } from "@/lib/site";
export const metadata = { title: "Delivery & refunds" };
export default async function Page() {
  const s = await loadSettings();
  const d = s.fulfilment.delivery;
  return (
    <div className="container-x max-w-3xl space-y-4 py-12 text-cream/80">
      <h1 className="font-display text-6xl font-bold uppercase text-cream">Delivery &amp; refunds</h1>
      <p><b className="text-cream">Delivery:</b> {d.enabled ? `${d.estimate || "We deliver around Lekki."} ${d.feeNote}` : "Delivery is currently unavailable — pickup only."} {d.minOrder > 0 && `Minimum order ${naira(d.minOrder)}.`}</p>
      <p><b className="text-cream">Pickup:</b> {s.fulfilment.pickup.enabled ? `Ready in about ${s.fulfilment.pickup.prepMinutes} minutes. ${s.fulfilment.pickup.instructions}` : "Currently unavailable."}</p>
      <p><b className="text-cream">Refunds:</b> If we reject or cancel a paid order, we refund the full amount to the account you paid from. Message us on WhatsApp if something is wrong with your order.</p>
    </div>
  );
}
