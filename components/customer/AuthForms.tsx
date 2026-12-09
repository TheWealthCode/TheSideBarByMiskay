"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input } from "@/components/ui/kit";
import { api } from "@/lib/client";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api(`/api/auth/customer/${mode}`, { body: mode === "login" ? { email: f.email, password: f.password } : f });
      router.push("/account");
      router.refresh();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Something went wrong.");
      setBusy(false);
    }
  }
  return (
    <div className="container-x max-w-md py-16">
      <h1 className="font-display text-6xl font-bold uppercase">{mode === "login" ? "Sign in" : "Create account"}</h1>
      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === "register" && <Field label="Full name"><Input value={f.name} onChange={set("name")} autoComplete="name" required /></Field>}
        <Field label="Email"><Input type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></Field>
        {mode === "register" && <Field label="Phone / WhatsApp"><Input type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" /></Field>}
        <Field label="Password" hint={mode === "register" ? "At least 8 characters" : undefined}><Input type="password" value={f.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required /></Field>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</Button>
      </form>
      <p className="mt-5 text-sm text-cream/70">
        {mode === "login" ? <>New here? <Link className="text-sage underline" href="/register">Create an account</Link> · <Link className="text-sage underline" href="/forgot">Forgot password?</Link></> : <>Already have one? <Link className="text-sage underline" href="/login">Sign in</Link></>}
      </p>
      <p className="mt-3 text-xs text-cream/50">An account is optional — you can order as a guest.</p>
    </div>
  );
}

export function ResetForm() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const token = new URLSearchParams(window.location.search).get("token") || "";
    try {
      const r = await api<{ realm: string }>("/api/reset", { body: { token, password: pw } });
      setDone(true);
      setTimeout(() => router.push(r.realm === "admin" ? "/admin/login" : r.realm === "staff" ? "/staff/login" : "/login"), 1500);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't reset.");
    }
  }
  return (
    <div className="container-x max-w-md py-16">
      <h1 className="font-display text-6xl font-bold uppercase">New password</h1>
      {done ? <p className="mt-6 text-sage">Password updated. Redirecting to sign in…</p> : (
        <form onSubmit={submit} className="mt-8 space-y-4">
          <Field label="New password" hint="At least 8 characters"><Input type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required /></Field>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <Button type="submit" className="w-full">Save password</Button>
        </form>
      )}
    </div>
  );
}
