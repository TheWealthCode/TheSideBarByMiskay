// Sessions & permissions for three separate realms: customer, staff, admin.
// Sessions are random tokens stored (hashed) in Redis; the browser only holds an httpOnly cookie.
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { ApiError } from "./errors";
import { db, K } from "./redis";
import { createAccount, countAccounts, getAccount, getAccountByEmail, rateLimit, updateAccount } from "./store";
import type { Account, Actor, Realm } from "./types";
import { ROLE_PRESETS, STAFF_PERMISSIONS } from "./types";

const COOKIE: Record<Realm, string> = { customer: "sb_c", staff: "sb_s", admin: "sb_a" };
const TTL: Record<Realm, number> = { customer: 30 * 86400, staff: 12 * 3600, admin: 8 * 3600 };
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
let dummyHash: string | null = null;

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export function checkPasswordStrength(pw: string) {
  if (typeof pw !== "string" || pw.length < 8) throw new ApiError(400, "Password must be at least 8 characters.");
  if (pw.length > 128) throw new ApiError(400, "Password is too long.");
}

export async function startSession(realm: Realm, accountId: string) {
  const token = randomBytes(32).toString("hex");
  await db().set(K.session(realm, sha(token)), { accountId, createdAt: Date.now() }, { ex: TTL[realm] });
  cookies().set(COOKIE[realm], token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: realm === "customer" ? "lax" : "strict",
    path: "/",
    maxAge: TTL[realm],
  });
}

export async function endSession(realm: Realm) {
  const token = cookies().get(COOKIE[realm])?.value;
  if (token) await db().del(K.session(realm, sha(token)));
  cookies().delete(COOKIE[realm]);
}

export async function currentAccount(realm: Realm): Promise<Account | null> {
  const token = cookies().get(COOKIE[realm])?.value;
  if (!token || token.length !== 64) return null;
  const s = await db().get<{ accountId: string }>(K.session(realm, sha(token)));
  if (!s) return null;
  const acct = await getAccount(realm, s.accountId);
  if (!acct || acct.status !== "active") return null;
  return acct;
}

function toActor(a: Account): Actor {
  if (a.realm === "admin") {
    return { realm: "admin", id: a.id, name: a.name, role: a.role ?? "editor", perms: new Set<string>(STAFF_PERMISSIONS), isOwner: a.role === "owner" };
  }
  const perms = a.permissions ?? ROLE_PRESETS[(a.role as keyof typeof ROLE_PRESETS) ?? "general"]?.permissions ?? [];
  return { realm: "staff", id: a.id, name: a.name, role: a.role ?? "general", perms: new Set<string>(perms), isOwner: false };
}

/** Staff OR admin (admins can use the staff tools). */
export async function currentActor(): Promise<Actor | null> {
  const staff = await currentAccount("staff");
  if (staff) return toActor(staff);
  const admin = await currentAccount("admin");
  return admin ? toActor(admin) : null;
}
export async function requireActor(perm?: string): Promise<Actor> {
  const a = await currentActor();
  if (!a) throw new ApiError(401, "Please sign in.");
  if (perm && !a.isOwner && !a.perms.has(perm)) throw new ApiError(403, "You don't have permission to do that.");
  return a;
}
export async function currentAdmin(): Promise<Actor | null> {
  const a = await currentAccount("admin");
  return a ? toActor(a) : null;
}
/** Admin portal. `ownerOnly` for staff accounts, settings, audit log. */
export async function requireAdmin(ownerOnly = false): Promise<Actor> {
  const a = await currentAdmin();
  if (!a) throw new ApiError(401, "Please sign in.");
  if (ownerOnly && !a.isOwner) throw new ApiError(403, "Only the owner can do that.");
  return a;
}
export async function requireCustomer(): Promise<Account> {
  const a = await currentAccount("customer");
  if (!a) throw new ApiError(401, "Please sign in.");
  return a;
}

/** Shared login for all realms with rate limiting. */
export async function login(realm: Realm, email: string, password: string, ip: string): Promise<Account> {
  const e = email.toLowerCase().trim();
  await rateLimit(`login:${realm}:${ip}`, 20, 600);
  await rateLimit(`login:${realm}:${e}`, 8, 600);

  let acct = await getAccountByEmail(realm, e);

  // Bootstrap the first owner from environment variables (only while no admin exists).
  if (!acct && realm === "admin" && (await countAccounts("admin")) === 0) {
    const be = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const bp = process.env.ADMIN_PASSWORD;
    if (be && bp && e === be && password === bp) {
      acct = await createAccount({ realm: "admin", name: "Owner", email: be, passwordHash: await hashPassword(bp), role: "owner" });
    }
  }

  // Compare against a dummy hash when the account is missing so timing doesn't reveal which emails exist.
  const dummy = (dummyHash ??= bcrypt.hashSync("not-a-real-password", 10));
  const ok = acct ? await verifyPassword(password, acct.passwordHash) : (await verifyPassword(password, dummy), false);
  if (!acct || !ok) throw new ApiError(401, "Incorrect email or password.");
  if (acct.status !== "active") throw new ApiError(403, "This account has been suspended. Please contact the owner.");
  await updateAccount(realm, acct.id, { lastLoginAt: Date.now() });
  await startSession(realm, acct.id);
  return acct;
}

// ───────────── Password reset (owner-issued link; no email provider needed) ─────────────
export async function createResetToken(realm: Realm, accountId: string): Promise<string> {
  const token = randomBytes(24).toString("hex");
  await db().set(K.reset(sha(token)), { realm, accountId }, { ex: 3600 });
  return token;
}
export async function consumeResetToken(token: string, newPassword: string): Promise<Realm> {
  checkPasswordStrength(newPassword);
  const key = K.reset(sha(token));
  const rec = await db().get<{ realm: Realm; accountId: string }>(key);
  if (!rec) throw new ApiError(400, "This reset link has expired or was already used.");
  await db().del(key);
  await updateAccount(rec.realm, rec.accountId, { passwordHash: await hashPassword(newPassword) });
  return rec.realm;
}
