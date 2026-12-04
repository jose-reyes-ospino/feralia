import crypto from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import { cityByCode, HAUNTED_LOFT, type City } from "./cities";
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
import { flights, gifts, letters, lofts, pigeons } from "./schema";

export class GameError extends Error {}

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
      message: "Si lees esto, el palomar de la colina sigue encendido.",
      arrivesAt: new Date(Date.now() + 45_000),
      outcome: "lost",
      landedLoftId: loft.id,
    });
    return loft;
  });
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
      if (f.outcome === "lost" && f.landedLoftId) {
        await tx.update(pigeons).set({ currentLoftId: f.landedLoftId, state: "stray", care: 0, lastCareAt: null }).where(eq(pigeons.id, f.pigeonId));
        await tx.insert(letters).values({ loftId: f.landedLoftId, fromLoftId: f.fromLoftId, pigeonId: f.pigeonId, body, kind: "stray" });
      } else if (f.outcome === "lost") {
        // Nowhere to land: it comes home much later, as something else.
        await tx.update(pigeons).set({ currentLoftId: f.toLoftId, state: "home", ghost: true }).where(eq(pigeons.id, f.pigeonId));
        if (body) await tx.insert(letters).values({ loftId: f.toLoftId, fromLoftId: f.fromLoftId, pigeonId: f.pigeonId, body: fade(body), kind: "ghost" });
      } else if (f.outcome === "raven") {
        await tx.update(pigeons).set({ currentLoftId: f.toLoftId, state: "home" }).where(eq(pigeons.id, f.pigeonId));
        if (body && f.landedLoftId) await tx.insert(letters).values({ loftId: f.landedLoftId, fromLoftId: f.fromLoftId, body, kind: "raven" });
      } else {
        await tx.update(pigeons).set({ currentLoftId: f.toLoftId, state: "home" }).where(eq(pigeons.id, f.pigeonId));
        if (body) await tx.insert(letters).values({ loftId: f.toLoftId, fromLoftId: f.fromLoftId, pigeonId: f.pigeonId, body, kind: "letter" });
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
  if (!p) throw new GameError("Esa paloma no está en tu palomar.");
  if (p.homeLoftId === loft.id) throw new GameError("Esa paloma ya está en su casa: solo vuela de vuelta a casa.");
  if (p.state !== "away" && p.state !== "stray") throw new GameError("Esa paloma no puede volar ahora.");

  const [home] = await db.select().from(lofts).where(eq(lofts.id, p.homeLoftId)).limit(1);
  if (!home) throw new GameError("Su palomar ya no existe.");

  const now = new Date();
  const ms = flightMs(distanceKm(loft, home), timeScale());
  let outcome = decideOutcome(Math.random(), isNight(loft.lon, now) || isNight(home.lon, now));
  let landed: string | null = null;
  if (outcome === "lost" || outcome === "raven") landed = await randomOtherLoft(db, [loft.id, home.id]);
  if (outcome === "raven" && !landed) outcome = "arrive";
  // Lost with nowhere to land becomes a ghost: it takes three times as long.
  const arrivesAt = new Date(now.getTime() + (outcome === "lost" && !landed ? ms * 3 : ms));

  await db.transaction(async (tx) => {
    await tx.update(pigeons).set({ state: "flying", currentLoftId: null }).where(eq(pigeons.id, p.id));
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
  return { arrivesAt, homeName: home.name };
}

/** Caring for a stray. Enough care and it forgets its old home. */
export async function careForStray(db: DB, loft: Loft, pigeonId: string): Promise<"cared" | "adopted"> {
  const [p] = await db.select().from(pigeons).where(and(eq(pigeons.id, pigeonId), eq(pigeons.currentLoftId, loft.id), eq(pigeons.state, "stray"))).limit(1);
  if (!p) throw new GameError("No hay una paloma extraviada así en tu palomar.");
  const now = new Date();
  if (!canCare(p.lastCareAt, now, timeScale())) throw new GameError("Está descansando. Vuelve más tarde.");
  const care = p.care + 1;
  if (care >= ADOPT_CARE) {
    await db.update(pigeons).set({ care, lastCareAt: now, homeLoftId: loft.id, state: "home", ghost: false }).where(eq(pigeons.id, p.id));
    return "adopted";
  }
  await db.update(pigeons).set({ care, lastCareAt: now }).where(eq(pigeons.id, p.id));
  return "cared";
}

/** Put one of your own pigeons in a cage for someone else. They get your address. */
export async function makeGift(db: DB, loft: Loft, pigeonId: string): Promise<string> {
  const [p] = await db.select().from(pigeons).where(and(eq(pigeons.id, pigeonId), eq(pigeons.currentLoftId, loft.id), eq(pigeons.homeLoftId, loft.id), eq(pigeons.state, "home"))).limit(1);
  if (!p) throw new GameError("Solo puedes regalar palomas nacidas en tu palomar que estén en casa.");
  const code = crypto.randomBytes(9).toString("base64url");
  await db.transaction(async (tx) => {
    await tx.update(pigeons).set({ state: "gifted", currentLoftId: null }).where(eq(pigeons.id, p.id));
    await tx.insert(gifts).values({ code, pigeonId: p.id, fromLoftId: loft.id });
  });
  return code;
}

export async function cancelGift(db: DB, loft: Loft, code: string) {
  const [g] = await db.select().from(gifts).where(and(eq(gifts.code, code), eq(gifts.fromLoftId, loft.id), isNull(gifts.claimedBy))).limit(1);
  if (!g) throw new GameError("Ese regalo ya no está.");
  await db.transaction(async (tx) => {
    await tx.delete(gifts).where(eq(gifts.code, code));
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
    if (!claimed[0]) throw new GameError("Este regalo ya fue reclamado o es tuyo.");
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
    .where(eq(letters.loftId, loft.id))
    .orderBy(desc(letters.createdAt))
    .limit(30);

  const otherIds = [...new Set([...here.map((p) => p.homeLoftId), ...away.map((p) => p.currentLoftId).filter((x): x is string => !!x)])];
  const others = otherIds.length ? await db.select().from(lofts).where(inArray(lofts.id, otherIds)) : [];
  const byId = new Map(others.map((l) => [l.id, l]));

  const openGifts = await db.select().from(gifts).where(and(eq(gifts.fromLoftId, loft.id), isNull(gifts.claimedBy)));

  return { here, away, outgoing, incoming, inbox, lofts: byId, openGifts };
}

export function cityLabel(code: string) {
  return cityByCode(code)?.name ?? code;
}
