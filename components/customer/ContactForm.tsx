"use client";
import { useState } from "react";
import { Button, Field, Input, Textarea } from "@/components/ui/kit";
import { api } from "@/lib/client";
export default function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", phone: "", message: "" });
  const [state, setState] = useState<"idle" | "sent" | string>("idle");
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await api("/api/contact", { body: f }); setState("sent"); } catch (x) { setState(x instanceof Error ? x.message : "Couldn't send."); }
  }
  if (state === "sent") return <p role="status" className="mt-8 text-sage">Thanks — we&apos;ll get back to you.</p>;
  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <Field label="Name"><Input value={f.name} onChange={set("name")} required /></Field>
      <Field label="Email"><Input type="email" value={f.email} onChange={set("email")} required /></Field>
      <Field label="Phone (optional)"><Input value={f.phone} onChange={set("phone")} /></Field>
      <Field label="Message"><Textarea value={f.message} onChange={set("message")} required minLength={5} /></Field>
      {state !== "idle" && <p role="alert" className="text-sm text-danger">{state}</p>}
      <Button type="submit">Send message</Button>
    </form>
  );
}
