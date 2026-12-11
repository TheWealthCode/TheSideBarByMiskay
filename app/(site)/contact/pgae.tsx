import ContactForm from "@/components/customer/ContactForm";
import { loadSettings } from "@/lib/site";
import { waLink } from "@/lib/whatsapp";
export const metadata = { title: "Contact" };
export default async function Page() {
  const s = await loadSettings();
  return (
    <div className="container-x max-w-xl py-12">
      <h1 className="font-display text-6xl font-bold uppercase">Contact</h1>
      <p className="mt-3 text-cream/75">Fastest reply: <a className="text-sage underline" target="_blank" rel="noopener noreferrer" href={waLink(s.business.whatsapp)}>WhatsApp +{s.business.whatsapp}</a></p>
      <ContactForm />
    </div>
  );
}
