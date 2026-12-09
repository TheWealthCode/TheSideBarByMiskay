import LoginForm from "@/components/staff/LoginForm";
export const metadata = { title: "Editor sign in", robots: { index: false, follow: false } };
export default function Page() { return <LoginForm realm="admin" title="Editor portal" />; }
