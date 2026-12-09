import PortalShell from "@/components/staff/PortalShell";
export const metadata = { title: "Editor portal", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell
      realm="admin"
      title="Editor"
      nav={[
        { href: "/admin", label: "Dashboard" }, { href: "/admin/orders", label: "Orders" }, { href: "/admin/menu", label: "Menu" }, { href: "/admin/ingredients", label: "Ingredients" },
        { href: "/admin/availability", label: "Availability" }, { href: "/admin/coupons", label: "Coupons" }, { href: "/admin/customers", label: "Customers" }, { href: "/admin/messages", label: "Messages" },
        { href: "/admin/settings", label: "Settings" }, { href: "/admin/staff", label: "Staff accounts", ownerOnly: true }, { href: "/admin/admins", label: "Editor accounts", ownerOnly: true },
        { href: "/admin/audit", label: "Audit log", ownerOnly: true }, { href: "/admin/notifications", label: "Notifications" },
      ]}
    >
      {children}
    </PortalShell>
  );
}
