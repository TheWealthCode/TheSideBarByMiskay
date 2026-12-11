import SiteShell from "@/components/customer/SiteShell";
import { loadSettings } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await loadSettings();
  return <SiteShell settings={settings}>{children}</SiteShell>;
}
