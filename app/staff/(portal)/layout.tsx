import PortalShell from "@/components/staff/PortalShell";
export const metadata = { title: "Staff portal", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell realm="staff" title="Staff" nav={[{ href: "/staff", label: "Live orders" }, { href: "/staff/history", label: "Order history" }, { href: "/staff/availability", label: "Availability" }, { href: "/staff/notifications", label: "Notifications" }]}>
      {children}
    </PortalShell>
  );
}
