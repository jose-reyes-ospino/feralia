/**
 * Integration tests for the cozy house server rules, on a throwaway PGlite database.
 * Requirements: .kiro/specs/cozy-house/requirements.md (R1, R2, R3, R6.3).
 */
import { eq } from "drizzle-orm";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "palomar-cozy-test-"));
process.env.PGLITE_DIR = path.join(dir, "db");
process.env.TIME_SCALE = "100000"; // flights and cooldowns take almost no time
process.env.HATCH_HOURS = "0.001"; // 3.6s / TIME_SCALE is under the 1s floor, so one egg per second
delete process.env.DATABASE_URL;

const { getDb } = await import("./db");
const { createUser } = await import("./auth");
const world = await import("./world");
const { CITIES } = await import("./cities");
const { lofts, pigeons } = await import("./schema");
const { parseAppearance, DEFAULT_APPEARANCE } = await import("./appearance");
const { MAX_PIGEONS } = await import("./game");

type Db = Awaited<ReturnType<typeof getDb>>;
type Loft = Awaited<ReturnType<typeof world.createLoft>>;

const later = (ms: number) => new Date(Date.now() + ms);
// loftView gains fields in this feature; read them loosely so the file type-checks before and after.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const asAny = (v: unknown) => v as any;

let db: Db;
let n = 0;

async function newLoft(name = `Loft${++n}`): Promise<Loft> {
  const u = await createUser(db);
  return world.createLoft(db, u.userId, name, CITIES[n % CITIES.length]);
}
/** Re-reads the loft row (the object returned by createLoft goes stale when the db changes). */
async function fresh(l: Loft): Promise<Loft> {
  const [row] = await db.select().from(lofts).where(eq(lofts.id, l.id));
  return row;
}
async function resolveAll() {
  for (let i = 0; i < 3; i++) await world.resolveDueFlights(db, later(3_600_000));
}
const flockSize = async (l: Loft) => (await db.select().from(pigeons).where(eq(pigeons.homeLoftId, l.id))).length;
async function homePigeon(l: Loft) {
  const v = await world.loftView(db, l);
  return v.here.find((p) => p.homeLoftId === l.id && p.state === "home")!;
}
/** Pins last_hatch_at so the egg count is deterministic. Returns the instant. */
async function pinLastHatch(l: Loft): Promise<Date> {
  const t0 = new Date(Date.now() - 1_000_000);
  await db.update(lofts).set({ lastHatchAt: t0 }).where(eq(lofts.id, l.id));
  return t0;
}
/** A gift between two lofts makes them friends (one holds the other's pigeon). */
async function befriend(a: Loft, b: Loft) {
  const code = await world.makeGift(db, a, (await homePigeon(a)).id);
  await world.claimGift(db, b, code);
}

beforeAll(async () => {
  db = await getDb();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("R1 the flock grows", () => {
  it("R1.1: hatches one egg per step, up to MAX_PIGEONS, and never above", async () => {
    const loft = await newLoft();
    expect(await flockSize(loft)).toBe(4);
    const t0 = await pinLastHatch(loft);

    expect(await world.hatchEggs(db, await fresh(loft), new Date(t0.getTime() + 500))).toBe(0);
    expect(await flockSize(loft)).toBe(4);

    expect(await world.hatchEggs(db, await fresh(loft), new Date(t0.getTime() + 3500))).toBe(3);
    expect(await flockSize(loft)).toBe(7);

    expect(await world.hatchEggs(db, await fresh(loft), new Date(t0.getTime() + 3_600_000))).toBe(MAX_PIGEONS - 7);
    expect(await flockSize(loft)).toBe(MAX_PIGEONS);

    expect(await world.hatchEggs(db, await fresh(loft), new Date(t0.getTime() + 36_000_000))).toBe(0);
    expect(await flockSize(loft)).toBe(MAX_PIGEONS);
    expect(MAX_PIGEONS).toBe(12);
  });

  it("R1.1: the haunted stray does not count toward the flock", async () => {
    const loft = await newLoft();
    await resolveAll(); // the stray lands at this loft
    const t0 = await pinLastHatch(loft);
    await world.hatchEggs(db, await fresh(loft), new Date(t0.getTime() + 3_600_000));
    expect(await flockSize(loft)).toBe(MAX_PIGEONS);
  });

  it("R1.4: two concurrent hatchEggs calls do not double-hatch", async () => {
    const loft = await newLoft();
    const t0 = await pinLastHatch(loft);
    const now = new Date(t0.getTime() + 3500); // exactly 3 eggs are due
    const l = await fresh(loft);
    const [x, y] = await Promise.all([world.hatchEggs(db, l, now), world.hatchEggs(db, l, now)]);
    expect(x + y).toBe(3);
    expect(await flockSize(loft)).toBe(7);
  });

  it("R1.4: many concurrent calls near the cap never exceed MAX_PIGEONS", async () => {
    const loft = await newLoft();
    const t0 = await pinLastHatch(loft);
    const now = new Date(t0.getTime() + 3_600_000);
    const l = await fresh(loft);
    const results = await Promise.all(Array.from({ length: 5 }, () => world.hatchEggs(db, l, now)));
    expect(results.reduce((a, b) => a + b, 0)).toBe(MAX_PIGEONS - 4);
    expect(await flockSize(loft)).toBe(MAX_PIGEONS);
  });

  it("R1.3: hatchlings have a valid, unlocked appearance and a name", async () => {
    const loft = await newLoft();
    const t0 = await pinLastHatch(loft);
    await world.hatchEggs(db, await fresh(loft), new Date(t0.getTime() + 3_600_000));
    const view = asAny(await world.loftView(db, await fresh(loft)));
    const mine = view.here.filter((p: { homeLoftId: string }) => p.homeLoftId === loft.id);
    expect(mine).toHaveLength(MAX_PIGEONS);
    for (const p of mine) {
      expect(parseAppearance(p.appearance, { allowLocked: false })).not.toBeNull();
      expect(p.name.length).toBeGreaterThan(0);
    }
    // the raw column of the new rows is valid too, not only the parsed view
    const rows = await db.select().from(pigeons).where(eq(pigeons.homeLoftId, loft.id));
    const hatched = rows.filter((r) => r.appearance != null);
    expect(hatched.length).toBeGreaterThanOrEqual(MAX_PIGEONS - 4);
    for (const r of hatched) expect(parseAppearance(r.appearance, { allowLocked: false })).not.toBeNull();
  });

  it("R1.2: loftView growth reports level, nests, flock and the next hatch time", async () => {
    const loft = await newLoft();
    const g = asAny(await world.loftView(db, await fresh(loft))).growth;
    expect(g).toMatchObject({ level: 1, nests: 6, flock: 4 });
    expect(g.nextHatchAt).toBeTruthy();

    const t0 = await pinLastHatch(loft);
    await world.hatchEggs(db, await fresh(loft), new Date(t0.getTime() + 3_600_000));
    const full = asAny(await world.loftView(db, await fresh(loft))).growth;
    expect(full).toMatchObject({ level: 3, nests: 12, flock: 12 });
    expect(full.nextHatchAt).toBeNull();
  });
});

describe("R2 painting pigeons", () => {
  const paint = { plumage: "chocolate", pattern: "check", neck: "copper", scarf: "pumpkin", ring: "silver" };

  it("R2.1/R2.4: a valid appearance is stored and visible in loftView", async () => {
    const loft = await newLoft();
    const p = await homePigeon(loft);
    await world.paintPigeon(db, loft, p.id, { ...paint, extra: "<script>" });
    const view = asAny(await world.loftView(db, loft));
    const row = view.here.find((x: { id: string }) => x.id === p.id);
    expect(row.appearance).toEqual(paint); // extra keys dropped
    const [raw] = await db.select().from(pigeons).where(eq(pigeons.id, p.id));
    expect(raw.appearance).toEqual(paint);
  });

  it("R2.1: painting again replaces the previous look", async () => {
    const loft = await newLoft();
    const p = await homePigeon(loft);
    await world.paintPigeon(db, loft, p.id, paint);
    await world.paintPigeon(db, loft, p.id, DEFAULT_APPEARANCE);
    const row = asAny(await world.loftView(db, loft)).here.find((x: { id: string }) => x.id === p.id);
    expect(row.appearance).toEqual(DEFAULT_APPEARANCE);
  });

  it("R2.2: invalid values throw badLook and change nothing", async () => {
    const loft = await newLoft();
    const p = await homePigeon(loft);
    await world.paintPigeon(db, loft, p.id, paint);
    const bad: unknown[] = [
      null,
      "blue-bar",
      42,
      [],
      {},
      { ...paint, plumage: "<script>alert(1)</script>" },
      { ...paint, ring: "#fff;background:url(x)" },
      { ...paint, scarf: "nope" },
      { ...paint, pattern: undefined },
      { ...paint, neck: "a".repeat(10_000) },
    ];
    for (const raw of bad) {
      const err = await world.paintPigeon(db, loft, p.id, raw).catch((e) => e);
      expect(err).toBeInstanceOf(world.GameError);
      expect(err.key).toBe("badLook");
    }
    const row = asAny(await world.loftView(db, loft)).here.find((x: { id: string }) => x.id === p.id);
    expect(row.appearance).toEqual(paint);
  });

  it("R2.3: ghost plumage throws lockedLook until lofts.ghost_unlocked is true", async () => {
    const loft = await newLoft();
    const p = await homePigeon(loft);
    const ghost = { ...paint, plumage: "ghost" };
    const err = await world.paintPigeon(db, loft, p.id, ghost).catch((e) => e);
    expect(err).toBeInstanceOf(world.GameError);
    expect(err.key).toBe("lockedLook");

    await db.update(lofts).set({ ghostUnlocked: true }).where(eq(lofts.id, loft.id));
    await world.paintPigeon(db, await fresh(loft), p.id, ghost);
    const row = asAny(await world.loftView(db, await fresh(loft))).here.find((x: { id: string }) => x.id === p.id);
    expect(row.appearance).toEqual(ghost);
  });

  it("R2.3: unlocking is per loft", async () => {
    const a = await newLoft();
    const b = await newLoft();
    await db.update(lofts).set({ ghostUnlocked: true }).where(eq(lofts.id, a.id));
    const err = await world.paintPigeon(db, await fresh(b), (await homePigeon(b)).id, { ...paint, plumage: "ghost" }).catch((e) => e);
    expect(err.key).toBe("lockedLook");
  });

  it("R2.1: a pigeon that is not yours cannot be painted", async () => {
    const a = await newLoft();
    const b = await newLoft();
    const pa = await homePigeon(a);
    await expect(world.paintPigeon(db, b, pa.id, paint)).rejects.toBeInstanceOf(world.GameError);
    await expect(world.paintPigeon(db, b, "00000000-0000-4000-8000-000000000000", paint)).rejects.toBeInstanceOf(world.GameError);
    const [raw] = await db.select().from(pigeons).where(eq(pigeons.id, pa.id));
    expect(raw.appearance).not.toEqual(paint);
  });

  it("R2.1: a visiting pigeon (born elsewhere) cannot be painted by its host", async () => {
    const a = await newLoft();
    const b = await newLoft();
    const p = await homePigeon(a);
    await world.claimGift(db, b, await world.makeGift(db, a, p.id)); // p is now at b, away
    await expect(world.paintPigeon(db, b, p.id, paint)).rejects.toBeInstanceOf(world.GameError);
  });

  it("R2.1: a pigeon that is not at home cannot be painted (gifted, flying)", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const a = await newLoft();
    const b = await newLoft();
    const [p1, p2] = (await world.loftView(db, a)).here.filter((x) => x.state === "home");
    await world.makeGift(db, a, p1.id); // gifted
    await expect(world.paintPigeon(db, a, p1.id, paint)).rejects.toBeInstanceOf(world.GameError);

    await befriend(b, a);
    await world.sendToFriend(db, a, p2.id, b.id, "hola"); // flying
    await expect(world.paintPigeon(db, a, p2.id, paint)).rejects.toBeInstanceOf(world.GameError);
  });
});

describe("R3.1 friends", () => {
  it("after a gift both lofts are in each other's friendsOf", async () => {
    const a = await newLoft();
    const b = await newLoft();
    await befriend(a, b);
    expect((await world.friendsOf(db, a)).map((f) => f.id)).toContain(b.id);
    expect((await world.friendsOf(db, b)).map((f) => f.id)).toContain(a.id);
    const f = (await world.friendsOf(db, a)).find((x) => x.id === b.id)!;
    expect(f).toEqual({ id: b.id, name: b.name, city: b.city });
  });

  it("a stranger is not a friend, and you are not your own friend", async () => {
    const a = await newLoft();
    const stranger = await newLoft();
    const ids = (await world.friendsOf(db, a)).map((f) => f.id);
    expect(ids).not.toContain(stranger.id);
    expect(ids).not.toContain(a.id);
  });

  it("the haunted loft never appears, even after its stray lands and a letter arrives", async () => {
    const a = await newLoft();
    await resolveAll();
    const view = await world.loftView(db, a);
    expect(view.inbox.some((l) => l.letter.kind === "stray")).toBe(true); // there IS a letter from the haunted loft
    const friends = await world.friendsOf(db, a);
    const all = await db.select().from(lofts);
    const hauntedIds = all.filter((l) => l.userId === null).map((l) => l.id);
    expect(hauntedIds.length).toBeGreaterThan(0);
    for (const f of friends) expect(hauntedIds).not.toContain(f.id);
  });

  it("a letter link makes friends (not only a held pigeon)", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const a = await newLoft();
    const b = await newLoft();
    const code = await world.makeGift(db, a, (await homePigeon(a)).id);
    await world.claimGift(db, b, code);
    const gifted = (await world.loftView(db, b)).here.find((p) => p.homeLoftId === a.id)!;
    await world.sendPigeon(db, b, gifted.id, "gracias");
    await resolveAll(); // pigeon home again at a; letter from b in a's inbox; nobody holds anything of the other
    expect((await world.friendsOf(db, a)).map((f) => f.id)).toContain(b.id);
    expect((await world.friendsOf(db, b)).map((f) => f.id)).toContain(a.id);
  });

  it("a loft I blocked is not my friend", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const a = await newLoft();
    const b = await newLoft();
    await befriend(a, b);
    const gifted = (await world.loftView(db, b)).here.find((p) => p.homeLoftId === a.id)!;
    await world.sendPigeon(db, b, gifted.id, "hola desde b");
    await resolveAll();
    const letter = (await world.loftView(db, a)).inbox.find((l) => l.letter.body === "hola desde b")!;
    expect(letter).toBeTruthy();
    expect((await world.friendsOf(db, a)).map((f) => f.id)).toContain(b.id);

    await world.blockSender(db, a, letter.letter.id);
    expect((await world.friendsOf(db, a)).map((f) => f.id)).not.toContain(b.id);
  });

  it("R3.4/R6.4: sendToFriend to a non-friend throws notFriend", async () => {
    const a = await newLoft();
    const stranger = await newLoft();
    const p = await homePigeon(a);
    const err = await world.sendToFriend(db, a, p.id, stranger.id, "hola").catch((e) => e);
    expect(err).toBeInstanceOf(world.GameError);
    expect(err.key).toBe("notFriend");
    // a crafted id that is no loft at all
    const err2 = await world.sendToFriend(db, a, p.id, "00000000-0000-4000-8000-000000000000", "hola").catch((e) => e);
    expect(err2.key).toBe("notFriend");
    expect((await homePigeon(a)).id).toBe(p.id); // the pigeon never moved
    expect((await db.select().from(pigeons).where(eq(pigeons.id, p.id)))[0].state).toBe("home");
  });

  it("R6.4: the haunted loft cannot be targeted", async () => {
    const a = await newLoft();
    await resolveAll();
    const hauntedId = (await db.select().from(lofts)).find((l) => l.userId === null)!.id;
    const err = await world.sendToFriend(db, a, (await homePigeon(a)).id, hauntedId, "hola").catch((e) => e);
    expect(err.key).toBe("notFriend");
  });

  it("R3.2: only your own pigeon, at home, with a non-empty letter", async () => {
    const a = await newLoft();
    const b = await newLoft();
    await befriend(a, b);
    const visiting = (await world.loftView(db, b)).here.find((p) => p.homeLoftId === a.id)!;
    await expect(world.sendToFriend(db, b, visiting.id, a.id, "hola")).rejects.toBeInstanceOf(world.GameError); // not born here
    const mine = await homePigeon(b);
    await expect(world.sendToFriend(db, b, mine.id, a.id, "")).rejects.toBeInstanceOf(world.GameError);
    expect((await db.select().from(pigeons).where(eq(pigeons.id, mine.id)))[0].state).toBe("home");
  });
});

describe("R3.3/R3.4 round trip with a painted pigeon", () => {
  it("A paints P, sends it to friend B; B replies with P; P is home at A", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99); // always arrives
    const a = await newLoft();
    const b = await newLoft();
    await befriend(a, b);

    const p = await homePigeon(a);
    const paint = { plumage: "pied", pattern: "none", neck: "bronze", scarf: "moss", ring: "red" };
    await world.paintPigeon(db, a, p.id, paint);
    const sent = await world.sendToFriend(db, a, p.id, b.id, "Ven a ver la niebla");
    expect(sent.arrivesAt).toBeInstanceOf(Date);
    expect((await db.select().from(pigeons).where(eq(pigeons.id, p.id)))[0].state).toBe("flying");

    await resolveAll();
    const [atB] = await db.select().from(pigeons).where(eq(pigeons.id, p.id));
    expect(atB.currentLoftId).toBe(b.id);
    expect(atB.state).toBe("away");
    expect(atB.homeLoftId).toBe(a.id);

    const viewB = asAny(await world.loftView(db, b));
    const letter = viewB.inbox.find((l: { letter: { body: string } }) => l.letter.body === "Ven a ver la niebla");
    expect(letter).toBeTruthy();
    expect(letter.letter.kind).toBe("letter");
    expect(letter.pigeon).toMatchObject({ id: p.id, name: p.name });
    expect(letter.pigeon.appearance).toEqual(paint);
    const perched = viewB.here.find((x: { id: string }) => x.id === p.id);
    expect(perched.appearance).toEqual(paint);

    await world.sendPigeon(db, b, p.id, "Ya la vi, gracias");
    await resolveAll();
    const [back] = await db.select().from(pigeons).where(eq(pigeons.id, p.id));
    expect(back.currentLoftId).toBe(a.id);
    expect(back.state).toBe("home");

    const viewA = asAny(await world.loftView(db, a));
    const reply = viewA.inbox.find((l: { letter: { body: string } }) => l.letter.body === "Ya la vi, gracias");
    expect(reply).toBeTruthy();
    expect(reply.pigeon.appearance).toEqual(paint);
    expect(viewA.here.find((x: { id: string }) => x.id === p.id).appearance).toEqual(paint);
  });

  it("after A blocks B, B is no longer a friend and sendToFriend refuses", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const a = await newLoft();
    const b = await newLoft();
    await befriend(a, b);
    // b blocks a via a letter a sent earlier
    const visiting = (await world.loftView(db, b)).here.find((p) => p.homeLoftId === a.id)!;
    await world.sendPigeon(db, b, visiting.id, "ping"); // b -> a
    await resolveAll();
    const l = (await world.loftView(db, a)).inbox.find((x) => x.letter.body === "ping")!;
    expect(l).toBeTruthy();
    // a blocks b: now b is no longer a friend of a, so a cannot send to b
    await world.blockSender(db, a, l.letter.id);
    const err = await world.sendToFriend(db, a, (await homePigeon(a)).id, b.id, "hola").catch((e) => e);
    expect(err.key).toBe("notFriend");
  });
});

describe("R6.3 guarded moves", () => {
  it("two concurrent sendToFriend calls for one pigeon: exactly one succeeds", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const a = await newLoft();
    const b = await newLoft();
    await befriend(a, b);
    const p = await homePigeon(a);
    const results = await Promise.allSettled([world.sendToFriend(db, a, p.id, b.id, "uno"), world.sendToFriend(db, a, p.id, b.id, "dos")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(world.GameError);

    await resolveAll();
    const letters = asAny(await world.loftView(db, b)).inbox.filter((l: { letter: { body: string } }) => ["uno", "dos"].includes(l.letter.body));
    expect(letters).toHaveLength(1); // one flight, one letter
    expect((await db.select().from(pigeons).where(eq(pigeons.id, p.id)))[0].currentLoftId).toBe(b.id);
  });
});
