import crypto from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { getDb, type DB } from "./db";
import { authTokens, rateEvents, users } from "./schema";
import { PHRASE_WORDS } from "./words";

export const KEY_COOKIE = "palomar_llave";
export const SEAL_COOKIE = "palomar_sello";
const KEY_MAX_AGE = 400 * 24 * 60 * 60; // Chrome caps cookies at 400 days.
const RESTORE_LIMIT_PER_HOUR = 5;
export const CREATE_LIMIT_PER_HOUR = 5;
/** 8 words from ~190: about 60 bits. Long enough that guessing is hopeless. */
export const SEAL_WORDS = 8;

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

function pepper(): string {
  const secret = process.env.SECRET;
  if (!secret && process.env.NODE_ENV === "production") throw new Error("SECRET is required in production");
  return secret || "dev-only-secret-change-me";
}

export function normalizePhrase(p: string): string {
  return p
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .join(" ");
}

/** Phrases have no per-user salt (we look users up by them), so we use a keyed hash instead. */
export const phraseHash = (p: string) => crypto.createHmac("sha256", pepper()).update(normalizePhrase(p)).digest("hex");

export function newPhrase(): string {
  return Array.from({ length: SEAL_WORDS }, () => PHRASE_WORDS[crypto.randomInt(PHRASE_WORDS.length)]).join(" ");
}

const cookieBase = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
});

/** Gives this browser a fresh key. Only its hash goes to the database. */
export async function issueKey(db: DB, userId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.insert(authTokens).values({ tokenHash: sha256(token), userId });
  (await cookies()).set(KEY_COOKIE, token, { ...cookieBase(), maxAge: KEY_MAX_AGE });
}

export async function showSealOnce(phrase: string) {
  (await cookies()).set(SEAL_COOKIE, phrase, { ...cookieBase(), maxAge: 60 * 60 });
}

export async function currentUserId(): Promise<string | null> {
  const token = (await cookies()).get(KEY_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db.select().from(authTokens).where(eq(authTokens.tokenHash, sha256(token))).limit(1);
  return row?.userId ?? null;
}

export async function createUser(db: DB): Promise<{ userId: string; phrase: string }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const phrase = newPhrase();
    const inserted = await db
      .insert(users)
      .values({ recoveryHash: phraseHash(phrase) })
      .onConflictDoNothing()
      .returning({ id: users.id });
    if (inserted[0]) return { userId: inserted[0].id, phrase };
  }
  throw new Error("could not create a unique recovery phrase");
}

/**
 * The caller's IP. On Vercel both headers are set by the platform and cannot be spoofed;
 * behind another proxy, make sure it overwrites them.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "local").trim().slice(0, 64);
}

/** Counts this IP's recent `kind` actions. Returns false once the limit is reached. */
export async function rateLimit(kind: string, limit: number, windowMs: number): Promise<boolean> {
  const db = await getDb();
  const ip = await clientIp();
  const since = new Date(Date.now() - windowMs);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(rateEvents)
    .where(and(eq(rateEvents.kind, kind), eq(rateEvents.ip, ip), gt(rateEvents.at, since)));
  if (n >= limit) return false;
  await db.insert(rateEvents).values({ kind, ip });
  // Keep the table small.
  if (Math.random() < 0.05) await db.delete(rateEvents).where(lt(rateEvents.at, new Date(Date.now() - 24 * 60 * 60 * 1000)));
  return true;
}

export type RestoreResult = "ok" | "wrong" | "limited";

/** Recovery: a matching phrase gets a new key, and every old key is revoked. */
export async function restoreWithPhrase(phrase: string): Promise<RestoreResult> {
  if (!(await rateLimit("restore", RESTORE_LIMIT_PER_HOUR, 60 * 60 * 1000))) return "limited";
  const db = await getDb();

  const [user] = await db.select().from(users).where(eq(users.recoveryHash, phraseHash(phrase))).limit(1);
  if (!user) return "wrong";
  await db.delete(authTokens).where(eq(authTokens.userId, user.id));
  await issueKey(db, user.id);
  return "ok";
}

export async function forgetThisBrowser() {
  const jar = await cookies();
  const token = jar.get(KEY_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(authTokens).where(eq(authTokens.tokenHash, sha256(token)));
  }
  jar.delete(KEY_COOKIE);
  jar.delete(SEAL_COOKIE);
}
