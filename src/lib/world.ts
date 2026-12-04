import crypto from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import { HAUNTED_LOFT, type City } from "./cities";
import { getDb, type DB } from "./db";
import {
  ADOPT_CARE,
  canCare,
  decideOutcome,
  distanceKm,
  fade,
  flightMs,
  isNight,
  PIGEON_NAMES,
  timeScale,
} from "./game";
import { HAUNTED_LETTER_KEY, type ErrKey } from "./i18n";
import { blocks, flights, gifts, letters, lofts, pigeons, reports } from "./schema";

export class GameError extends Error {
  constructor(public key: ErrKey) {
    super(key);
  }
}

type Loft = typeof lofts.$inferSelect;
type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

const pickName = () => PIGEON_NAMES[crypto.randomInt(PIGEON_NAMES.length)];

export async function loftOfUser(db: DB, userId: string): Promise<Loft | undefined> {
  const [loft] = await db.select().from(lofts).where(eq(lofts.userId, userId)).limit(1);
  return loft;
}

async function hauntedLoft(db: DB | Tx): Promise<Loft> {
  const [found] = await db.select().from(lofts).where(and(isNull(lofts.userId), eq(lofts.name, HAUNTED_LOFT.name))).limit(1);
  if (found) return found;
  const [made] = await db.insert(lofts).values({ ...HAUNTED_LOFT, userId: null }).returning();
  return made;
}

/** New player: a loft, four pigeons born there, and a stray from the haunted loft on its way. */
export async function createLoft(db: DB, userId: string, name: string, city: City): Promise<Loft> {
  return db.transaction(async (tx) => {
    const [loft] = await tx
      .insert(lofts)
      .values({ userId, name, city: city.code, lat: city.lat, lon: city.lon })
      .returning();
    const names = new Set<string>();
    while (names.size < 4) names.add(pickName());
    await tx.insert(pigeons).values([...names].map((n) => ({ name: n, homeLoftId: loft.id, currentLoftId: loft.id, state: "home" })));

    const haunted = await hauntedLoft(tx);
    const [ghost] = await tx
      .insert(pigeons)
      .values({ name: "¿Brisa?", homeLoftId: haunted.id, currentLoftId: null, state: "flying", ghost: true })
      .returning();
    await tx.insert(flights).values({
      pigeonId: ghost.id,
      fromLoftId: haunted.id,
      toLoftId: haunted.id,
      message: HAUNTED_LETTER_KEY,
      arrivesAt: new Date(Date.now() + 45_000),
      outcome: "lost",
      landedLoftId: loft.id,
    });
    return loft;
  });
}

/** Lofts reported by this many different lofts can no longer send letters to anyone. */
export const SILENCE_AFTER_REPORTS = 3;

/** False when the recipient blocked the sender, or the sender has been silenced by reports. */
async function canDeliver(db: DB | Tx, toLoftId: string, fromLoftId: string): Promise<boolean> {
  const [blocked] = await db
    .select({ x: blocks.blockerLoftId })
    .from(blocks)
    .where(and(eq(blocks.blockerLoftId, toLoftId), eq(blocks.blockedLoftId, fromLoftId)))
    .limit(1);
  if (blocked) return false;
  const [{ n }] = await db
    .select({ n: sql<number>`count(distinct ${reports.reporterLoftId})::int` })
    .from(reports)
    .where(eq(reports.reportedLoftId, fromLoftId));
  return n < SILENCE_AFTER_REPORTS;
}

/** Lands every flight whose arrival time has passed. Safe to call on every request. */
export async function resolveDueFlights(db: DB, now = new Date()) {
  const due = await db
    .select()
    .from(flights)
    .where(and(eq(flights.resolved, false), lte(flights.arrivesAt, now)))
    .orderBy(asc(flights.arrivesAt))
    .limit(50);

  for (const f of due) {
    await db.transaction(async (tx) => {
      const claimed = await tx
        .update(flights)
        .set({ resolved: true })
        .where(and(eq(flights.id, f.id), eq(flights.resolved, false)))
        .returning({ id: flights.id });
      if (!claimed[0]) return; // another request landed it first

      const body = f.message ?? "";
      const deliver = async (to: string, kind: string, text: string, pigeonId: string | null) => {
        if (text && (await canDeliver(tx, to, f.fromLoftId))) {
          await tx.insert(letters).values({ loftId: to, fromLoftId: f.fromLoftId, pigeonId, body: text, kind });
        }
      };
      if (f.outcome === "lost" && f.landedLoftId) {
        await tx.update(pigeons).set({ currentLoftId: f.landedLoftId, state: "stray", care: 0, lastCareAt: null }).where(eq(pigeons.id, f.pigeonId));
        await deliver(f.landedLoftId, "stray", body, f.pigeonId);
      } else if (f.outcome === "lost") {
        // Nowhere to land: it comes home much later, as something else.
        await tx.update(pigeons).set({ currentLoftId: f.toLoftId, state: "home", ghost: true }).where(eq(pigeons.id, f.pigeonId));
        if (body) await deliver(f.toLoftId, "ghost", fade(body), f.pigeonId);
      } else if (f.outcome === "raven") {
        await tx.update(pigeons).set({ currentLoftId: f.toLoftId, state: "home" }).where(eq(pigeons.id, f.pigeonId));
        if (f.landedLoftId) await deliver(f.landedLoftId, "raven", body, null);
      } else {
        await tx.update(pigeons).set({ currentLoftId: f.toLoftId, state: "home" }).where(eq(pigeons.id, f.pigeonId));
        await deliver(f.toLoftId, "letter", body, f.pigeonId);
      }
    });
  }
}

async function randomOtherLoft(db: DB | Tx, exclude: string[]): Promise<string | null> {
  const [row] = await db
    .select({ id: lofts.id })
    .from(lofts)
    .where(and(sql`${lofts.userId} is not null`, sql`${lofts.id} not in (${sql.join(exclude.map((id) => sql`${id}`), sql`, `)})`))
    .orderBy(sql`random()`)
    .limit(1);
  return row?.id ?? null;
}

/** A pigeon at your loft that belongs elsewhere flies home, carrying your note. */
export async function sendPigeon(db: DB, loft: Loft, pigeonId: string, message: string) {
  const [p] = await db.select().from(pigeons).where(and(eq(pigeons.id, pigeonId), eq(pigeons.currentLoftId, loft.id))).limit(1);
  if (!p) throw new GameError("notInLoft");
  if (p.homeLoftId === loft.id) throw new GameError("alreadyHome");
  if (p.state !== "away" && p.state !== "stray") throw new GameError("cantFly");

  const [home] = await db.select().from(lofts).where(eq(lofts.id, p.homeLoftId)).limit(1);
  if (!home) throw new GameError("loftGone");

  const now = new Date();
  const ms = flightMs(distanceKm(loft, home), timeScale());
  let outcome = decideOutcome(Math.random(), isNight(loft.lon, now) || isNight(home.lon, now));
  let landed: string | null = null;
  if (outcome === "lost" || outcome === "raven") landed = await randomOtherLoft(db, [loft.id, home.id]);
  if (outcome === "raven" && !landed) outcome = "arrive";
  // Lost with nowhere to land becomes a ghost: it takes three times as long.
  const arrivesAt = new Date(now.getTime() + (outcome === "lost" && !landed ? ms * 3 : ms));

  await db.transaction(async (tx) => {
    // Guarded move: two clicks at once cannot send the same pigeon twice.
    const moved = await tx
      .update(pigeons)
      .set({ state: "flying", currentLoftId: null })
      .where(and(eq(pigeons.id, p.id), eq(pigeons.currentLoftId, loft.id), inArray(pigeons.state, ["away", "stray"])))
      .returning({ id: pigeons.id });
    if (!moved[0]) throw new GameError("cantFly");
    await tx.insert(flights).values({
      pigeonId: p.id,
      fromLoftId: loft.id,
      toLoftId: home.id,
      message: message || null,
      arrivesAt,
      outcome,
      landedLoftId: landed,
    });
  });
  return { arrivesAt, homeName: home.name, haunted: home.userId === null };
}

/**
 * A pigeon born here, released on purpose into the fog with a letter. Like a message in a bottle,
 * it gets lost and lands at a random loft as a stray; whoever finds it can reply by sending it home.
 */
export async function releaseToFog(db: DB, loft: Loft, pigeonId: string, message: string) {
  if (!message) throw new GameError("needMessage");
  const [p] = await db
    .select()
    .from(pigeons)
    .where(and(eq(pigeons.id, pigeonId), eq(pigeons.currentLoftId, loft.id), eq(pigeons.homeLoftId, loft.id), eq(pigeons.state, "home")))
    .limit(1);
  if (!p) throw new GameError("cantFly");
  const landedId = await randomOtherLoft(db, [loft.id]);
  if (!landedId) throw new GameError("noOneOut");
  const [landed] = await db.select().from(lofts).where(eq(lofts.id, landedId)).limit(1);
  const arrivesAt = new Date(Date.now() + flightMs(distanceKm(loft, landed), timeScale()));

  await db.transaction(async (tx) => {
    const moved = await tx
      .update(pigeons)
      .set({ state: "flying", currentLoftId: null })
      .where(and(eq(pigeons.id, p.id), eq(pigeons.currentLoftId, loft.id), eq(pigeons.state, "home")))
      .returning({ id: pigeons.id });
    if (!moved[0]) throw new GameError("cantFly");
    await tx.insert(flights).values({ pigeonId: p.id, fromLoftId: loft.id, toLoftId: loft.id, message, arrivesAt, outcome: "lost", landedLoftId: landedId });
  });
  return { arrivesAt };
}

// ---- Cozy house contracts (spec: .kiro/specs/cozy-house/design.md). Bodies are filled in by workstream A. ----

/** Hatches every egg that is due for this loft. Returns how many hatched. */
export async function hatchEggs(_db: DB, _loft: Loft, _now = new Date()): Promise<number> {
  throw new Error("hatchEggs: not implemented yet");
}

/** Paints a pigeon born in this loft that is at home. `raw` is untrusted form data. */
export async function paintPigeon(_db: DB, _loft: Loft, _pigeonId: string, _raw: unknown): Promise<void> {
  throw new Error("paintPigeon: not implemented yet");
}

export interface Friend {
  id: string;
  name: string;
  city: string;
}

/** Lofts linked to this one (R3.1). Never the haunted loft, never a blocked loft. */
export async function friendsOf(_db: DB, _loft: Loft): Promise<Friend[]> {
  throw new Error("friendsOf: not implemented yet");
}

/** Sends one of this loft's pigeons, at home, to a friend's loft with a letter. */
export async function sendToFriend(_db: DB, _loft: Loft, _pigeonId: string, _friendId: string, _message: string): Promise<{ arrivesAt: Date }> {
  throw new Error("sendToFriend: not implemented yet");
}

/** Caring for a stray. Enough care and it forgets its old home. */
export async function careForStray(db: DB, loft: Loft, pigeonId: string): Promise<"cared" | "adopted"> {
  const [p] = await db.select().from(pigeons).where(and(eq(pigeons.id, pigeonId), eq(pigeons.currentLoftId, loft.id), eq(pigeons.state, "stray"))).limit(1);
  if (!p) throw new GameError("noStray");
  const now = new Date();
  if (!canCare(p.lastCareAt, now, timeScale())) throw new GameError("resting");
  const care = p.care + 1;
  const adopt = care >= ADOPT_CARE;
  const done = await db
    .update(pigeons)
    .set(adopt ? { care, lastCareAt: now, homeLoftId: loft.id, state: "home", ghost: false } : { care, lastCareAt: now })
    // Only if nobody cared for it in between (two tabs, double click).
    .where(and(eq(pigeons.id, p.id), eq(pigeons.care, p.care), eq(pigeons.currentLoftId, loft.id), eq(pigeons.state, "stray")))
    .returning({ id: pigeons.id });
  if (!done[0]) throw new GameError("resting");
  return adopt ? "adopted" : "cared";
}

/** Put one of your own pigeons in a cage for someone else. They get your address. */
export async function makeGift(db: DB, loft: Loft, pigeonId: string): Promise<string> {
  const [p] = await db.select().from(pigeons).where(and(eq(pigeons.id, pigeonId), eq(pigeons.currentLoftId, loft.id), eq(pigeons.homeLoftId, loft.id), eq(pigeons.state, "home"))).limit(1);
  if (!p) throw new GameError("giftOnlyOwn");
  const code = crypto.randomBytes(9).toString("base64url");
  await db.transaction(async (tx) => {
    const moved = await tx
      .update(pigeons)
      .set({ state: "gifted", currentLoftId: null })
      .where(and(eq(pigeons.id, p.id), eq(pigeons.currentLoftId, loft.id), eq(pigeons.state, "home")))
      .returning({ id: pigeons.id });
    if (!moved[0]) throw new GameError("giftOnlyOwn");
    await tx.insert(gifts).values({ code, pigeonId: p.id, fromLoftId: loft.id });
  });
  return code;
}

export async function cancelGift(db: DB, loft: Loft, code: string) {
  await db.transaction(async (tx) => {
    const [g] = await tx
      .delete(gifts)
      .where(and(eq(gifts.code, code), eq(gifts.fromLoftId, loft.id), isNull(gifts.claimedBy)))
      .returning();
    if (!g) throw new GameError("giftGone");
    await tx.update(pigeons).set({ state: "home", currentLoftId: loft.id }).where(eq(pigeons.id, g.pigeonId));
  });
}

export async function getGift(db: DB, code: string) {
  const [row] = await db
    .select({ gift: gifts, pigeon: pigeons, from: lofts })
    .from(gifts)
    .innerJoin(pigeons, eq(pigeons.id, gifts.pigeonId))
    .innerJoin(lofts, eq(lofts.id, gifts.fromLoftId))
    .where(eq(gifts.code, code))
    .limit(1);
  return row;
}

export async function claimGift(db: DB, loft: Loft, code: string) {
  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(gifts)
      .set({ claimedBy: loft.id })
      .where(and(eq(gifts.code, code), isNull(gifts.claimedBy), ne(gifts.fromLoftId, loft.id)))
      .returning();
    if (!claimed[0]) throw new GameError("giftClaimedOrOwn");
    await tx.update(pigeons).set({ state: "away", currentLoftId: loft.id }).where(eq(pigeons.id, claimed[0].pigeonId));
  });
}

export async function markRead(db: DB, loft: Loft, letterId: string) {
  await db.update(letters).set({ readAt: new Date() }).where(and(eq(letters.id, letterId), eq(letters.loftId, loft.id)));
}

/** Everything the loft screen needs, in one go. */
export async function loftView(db: DB, loft: Loft) {
  const here = await db.select().from(pigeons).where(eq(pigeons.currentLoftId, loft.id)).orderBy(asc(pigeons.createdAt));
  const mine = await db.select().from(pigeons).where(eq(pigeons.homeLoftId, loft.id));
  const away = mine.filter((p) => p.currentLoftId !== loft.id);

  const outgoing = await db
    .select({ flight: flights, pigeon: pigeons, to: lofts })
    .from(flights)
    .innerJoin(pigeons, eq(pigeons.id, flights.pigeonId))
    .innerJoin(lofts, eq(lofts.id, flights.toLoftId))
    .where(and(eq(flights.fromLoftId, loft.id), eq(flights.resolved, false)))
    .orderBy(asc(flights.arrivesAt));

  // Incoming flights stay a mystery: we only reveal how many and when the next lands.
  const incoming = await db
    .select({ arrivesAt: flights.arrivesAt })
    .from(flights)
    .where(and(eq(flights.resolved, false), sql`((${flights.toLoftId} = ${loft.id} and ${flights.outcome} <> 'lost') or ${flights.landedLoftId} = ${loft.id})`))
    .orderBy(asc(flights.arrivesAt));

  const inbox = await db
    .select({ letter: letters, from: lofts })
    .from(letters)
    .leftJoin(lofts, eq(lofts.id, letters.fromLoftId))
    .where(
      and(
        eq(letters.loftId, loft.id),
        sql`(${letters.fromLoftId} is null or ${letters.fromLoftId} not in (select blocked_loft_id from blocks where blocker_loft_id = ${loft.id}))`,
      ),
    )
    .orderBy(desc(letters.createdAt))
    .limit(30);

  const otherIds = [...new Set([...here.map((p) => p.homeLoftId), ...away.map((p) => p.currentLoftId).filter((x): x is string => !!x)])];
  const others = otherIds.length ? await db.select().from(lofts).where(inArray(lofts.id, otherIds)) : [];
  const byId = new Map(others.map((l) => [l.id, l]));

  const openGifts = await db.select().from(gifts).where(and(eq(gifts.fromLoftId, loft.id), isNull(gifts.claimedBy)));
  // Blocked lofts are listed without their names: a raven letter must not reveal its sender.
  const blocked = await db.select().from(blocks).where(eq(blocks.blockerLoftId, loft.id)).orderBy(desc(blocks.createdAt));

  return { here, away, outgoing, incoming, inbox, lofts: byId, openGifts, blocked };
}


/** The sender of one of my letters, if it can be blocked (not the haunted loft, not myself). */
async function senderOf(db: DB, loft: Loft, letterId: string) {
  const [row] = await db
    .select({ letter: letters, from: lofts })
    .from(letters)
    .innerJoin(lofts, eq(lofts.id, letters.fromLoftId))
    .where(and(eq(letters.id, letterId), eq(letters.loftId, loft.id)))
    .limit(1);
  if (!row || row.from.userId === null || row.from.id === loft.id) throw new GameError("cantBlock");
  return row;
}

export async function blockSender(db: DB, loft: Loft, letterId: string) {
  const { from } = await senderOf(db, loft, letterId);
  await db.insert(blocks).values({ blockerLoftId: loft.id, blockedLoftId: from.id }).onConflictDoNothing();
}

/** Reporting keeps a copy of the letter for review and blocks the sender. */
export async function reportSender(db: DB, loft: Loft, letterId: string) {
  const { letter, from } = await senderOf(db, loft, letterId);
  await db.transaction(async (tx) => {
    await tx
      .insert(reports)
      .values({ letterId: letter.id, reporterLoftId: loft.id, reportedLoftId: from.id, body: letter.body })
      .onConflictDoNothing();
    await tx.insert(blocks).values({ blockerLoftId: loft.id, blockedLoftId: from.id }).onConflictDoNothing();
  });
}

export async function unblock(db: DB, loft: Loft, blockedLoftId: string) {
  await db.delete(blocks).where(and(eq(blocks.blockerLoftId, loft.id), eq(blocks.blockedLoftId, blockedLoftId)));
}
