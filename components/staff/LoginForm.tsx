"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input } from "@/components/ui/kit";
import { api } from "@/lib/client";

export default function LoginForm({ realm, title }: { realm: "staff" | "admin"; title: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api(`/api/auth/${realm}/login`, { body: { email, password } });
      router.replace(`/${realm}`);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't sign in.");
      setBusy(false);
    }
  }
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <form onSubmit={submit} className="glass w-full max-w-sm space-y-4 rounded-3xl p-8">
        <h1 className="font-display text-4xl font-bold uppercase">{title}</h1>
        <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></Field>
        <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></Field>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
        <p className="text-xs text-cream/50">Forgot your password? Ask the owner for a reset link.</p>
      </form>
    </div>
  );
}
