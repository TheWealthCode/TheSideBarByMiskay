"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Field, Input } from "@/components/ui/kit";

export default function TrackForm() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [phone, setPhone] = useState("");
  useEffect(() => {
    try {
      const l = JSON.parse(localStorage.getItem("sb_last_order") || "null");
      if (l) { setId(l.id); setPhone(l.phone); }
    } catch { /* ignore */ }
  }, []);
  return (
    <div className="container-x max-w-md py-16">
      <h1 className="font-display text-6xl font-bold uppercase">Track order</h1>
      <p className="mt-2 text-cream/70">Enter your order number and the phone number you used at checkout.</p>
      <form className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); router.push(`/order/${encodeURIComponent(id.trim().toUpperCase())}?phone=${encodeURIComponent(phone.trim())}`); }}>
        <Field label="Order number"><Input value={id} onChange={(e) => setId(e.target.value)} placeholder="SB-261208-001" required /></Field>
        <Field label="Phone number"><Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required /></Field>
        <Button type="submit" className="w-full">Track</Button>
      </form>
    </div>
  );
}
