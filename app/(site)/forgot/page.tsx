import { loadSettings } from "@/lib/site";
import { waLink } from "@/lib/whatsapp";
export const metadata = { title: "Forgot password", robots: { index: false } };
export default async function Page() {
  const s = await loadSettings();
  return (
    <div className="container-x max-w-md py-16">
      <h1 className="font-display text-6xl font-bold uppercase">Forgot password</h1>
      <p className="mt-4 text-cream/75">We don&apos;t send reset emails. Message us on WhatsApp from the number on your account and we&apos;ll send you a one-hour reset link.</p>
      <a className="btn btn-primary mt-6" target="_blank" rel="noopener noreferrer" href={waLink(s.business.whatsapp, "Hello, I'd like a password reset link for my account. My email is: ")}>Ask on WhatsApp</a>
    </div>
  );
}
