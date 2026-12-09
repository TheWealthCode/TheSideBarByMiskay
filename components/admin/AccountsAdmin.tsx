"use client";
import { useCallback, useState } from "react";
import { Badge, Button, Field, Input, Modal, Select, Spinner, useToast } from "@/components/ui/kit";
import { api, usePolling } from "@/lib/client";
import { formatDateTime } from "@/lib/format";
import { PERMISSION_LABELS, ROLE_PRESETS, STAFF_PERMISSIONS, type Permission, type PublicAccount, type StaffRole } from "@/lib/types";

type Kind = "staff" | "admins" | "customers";
const REALM = { staff: "staff", admins: "admin", customers: "customer" } as const;

export default function AccountsAdmin({ kind }: { kind: Kind }) {
  const toast = useToast();
  const [list, setList] = useState<PublicAccount[] | null>(null);
  const [edit, setEdit] = useState<(Partial<PublicAccount> & { password?: string }) | null>(null);
  const [link, setLink] = useState("");
  const key = kind === "customers" ? "customers" : "accounts";
  const load = useCallback(async () => { if (!edit) setList((await api<Record<string, PublicAccount[]>>(`/api/admin/${kind}`))[key]); }, [edit, kind, key]);
  usePolling(load, 20000);
  const reload = async () => setList((await api<Record<string, PublicAccount[]>>(`/api/admin/${kind}`))[key]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    try {
      const base = { id: edit.id, name: edit.name, email: edit.email, status: edit.status ?? "active", password: edit.password || undefined };
      const body = kind === "staff"
        ? { ...base, phone: edit.phone, role: edit.role ?? "general", permissions: edit.permissions ?? ROLE_PRESETS.general.permissions }
        : { ...base, role: edit.role ?? "editor" };
      await api(`/api/admin/${kind}`, { body });
      setEdit(null); toast("Saved"); reload();
    } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function del(a: PublicAccount) {
    if (!confirm(`Delete ${a.name}?`)) return;
    try { await api(`/api/admin/${kind}?id=${a.id}`, { method: "DELETE" }); toast("Deleted"); reload(); } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function setStatus(a: PublicAccount) {
    try { await api("/api/admin/customers", { body: { id: a.id, status: a.status === "active" ? "suspended" : "active" } }); reload(); } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  async function reset(a: PublicAccount) {
    try { const r = await api<{ url: string }>("/api/admin/reset-link", { body: { realm: REALM[kind], id: a.id } }); setLink(r.url); } catch (x) { toast(x instanceof Error ? x.message : "Failed", "bad"); }
  }
  if (!list) return <div className="flex justify-center py-24"><Spinner /></div>;
  const title = kind === "staff" ? "Staff accounts" : kind === "admins" ? "Editor / admin accounts" : "Customers";
  const perms = new Set(edit?.permissions ?? []);

  return (
    <div>
      <div className="flex items-center justify-between"><h1 className="font-display text-5xl font-bold uppercase">{title}</h1>{kind !== "customers" && <Button onClick={() => setEdit({ role: kind === "staff" ? "general" : "editor", permissions: ROLE_PRESETS.general.permissions, status: "active" })}>Add account</Button>}</div>
      <ul className="mt-6 space-y-2">
        {list.length === 0 && <li className="text-cream/50">None yet.</li>}
        {list.map((a) => (
          <li key={a.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
            <div><p className="font-semibold">{a.name} {a.status === "suspended" && <Badge tone="bad">Suspended</Badge>} {a.role && <Badge>{kind === "staff" ? ROLE_PRESETS[a.role as StaffRole]?.label ?? a.role : a.role}</Badge>}</p><p className="text-xs text-cream/60">{a.email}{a.phone ? ` · ${a.phone}` : ""} · last sign-in {a.lastLoginAt ? formatDateTime(a.lastLoginAt) : "never"}</p></div>
            <div className="flex flex-wrap gap-2">
              {kind !== "customers" && <Button variant="ghost" onClick={() => setEdit(a)}>Edit</Button>}
              {kind === "customers" && <Button variant="ghost" onClick={() => setStatus(a)}>{a.status === "active" ? "Suspend" : "Reactivate"}</Button>}
              <Button variant="ghost" onClick={() => reset(a)}>Reset link</Button>
              {kind !== "customers" && <Button variant="ghost" onClick={() => del(a)}>Delete</Button>}
            </div>
          </li>
        ))}
      </ul>
      <Modal open={!!link} onClose={() => setLink("")} title="Password reset link">
        <p className="text-sm text-cream/70">Valid for one hour, single use. Send it to the person yourself (e.g. WhatsApp).</p>
        <input readOnly className="input mt-3" value={link} onFocus={(e) => e.target.select()} />
        <Button className="mt-3" onClick={() => { navigator.clipboard?.writeText(link); toast("Copied"); }}>Copy link</Button>
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit account" : "New account"}>
        {edit && (
          <form onSubmit={save} className="space-y-3">
            <Field label="Name"><Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required /></Field>
            <Field label="Email"><Input type="email" value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} required /></Field>
            {kind === "staff" && <Field label="Phone"><Input value={edit.phone ?? ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>}
            <Field label={edit.id ? "New password (leave blank to keep)" : "Password"} hint="At least 8 characters"><Input type="password" minLength={8} value={edit.password ?? ""} onChange={(e) => setEdit({ ...edit, password: e.target.value })} required={!edit.id} autoComplete="new-password" /></Field>
            {kind === "admins" && <Field label="Role"><Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}><option value="editor">Editor</option><option value="owner">Owner</option></Select></Field>}
            {kind === "staff" && (
              <>
                <Field label="Role preset"><Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value, permissions: [...ROLE_PRESETS[e.target.value as StaffRole].permissions] })}>{Object.entries(ROLE_PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
                <fieldset><legend className="label">Permissions</legend>
                  {STAFF_PERMISSIONS.map((p: Permission) => (
                    <label key={p} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={perms.has(p)} onChange={(e) => { const n = new Set(perms); e.target.checked ? n.add(p) : n.delete(p); setEdit({ ...edit, permissions: [...n] }); }} />{PERMISSION_LABELS[p]}</label>
                  ))}
                </fieldset>
              </>
            )}
            <Field label="Status"><Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as "active" | "suspended" })}><option value="active">Active</option><option value="suspended">Suspended</option></Select></Field>
            <Button type="submit" className="w-full">Save</Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
