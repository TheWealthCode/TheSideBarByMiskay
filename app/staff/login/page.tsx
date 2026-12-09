import LoginForm from "@/components/staff/LoginForm";
export const metadata = { title: "Staff sign in", robots: { index: false, follow: false } };
export default function Page() { return <LoginForm realm="staff" title="Staff portal" />; }
