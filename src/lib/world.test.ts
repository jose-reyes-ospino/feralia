import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "palomar-test-"));
process.env.PGLITE_DIR = path.join(dir, "db");
process.env.TIME_SCALE = "100000"; // cooldowns and flights take almost no time
delete process.env.DATABASE_URL;

const { getDb } = await import("./db");
const { createUser } = await import("./auth");
const world = await import("./world");
const { CITIES } = await import("./cities");

const later = (ms: number) => new Date(Date.now() + ms);

describe("the pigeon post", () => {
  let db: Awaited<ReturnType<typeof getDb>>;
  beforeAll(async () => {
    db = await getDb();
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("a gifted pigeon carries a letter back to its home", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99); // always arrives
    const a = await createUser(db);
    const b = await createUser(db);
    const ana = await world.createLoft(db, a.userId, "Ana", CITIES[0]);
    const leo = await world.createLoft(db, b.userId, "Leo", CITIES[1]);

    const viewA = await world.loftView(db, ana);
    expect(viewA.here).toHaveLength(4);

    const code = await world.makeGift(db, ana, viewA.here[0].id);
    await expect(world.claimGift(db, ana, code)).rejects.toThrow(); // not your own gift
    await world.claimGift(db, leo, code);

    const viewL = await world.loftView(db, leo);
    const gifted = viewL.here.find((p) => p.homeLoftId === ana.id)!;
    expect(gifted.state).toBe("away");

    await expect(world.sendPigeon(db, leo, viewL.here.find((p) => p.homeLoftId === leo.id)!.id, "hola")).rejects.toThrow(/alreadyHome/);
    await world.sendPigeon(db, leo, gifted.id, "Hola Ana, la niebla llegó.");
    await world.resolveDueFlights(db, later(3_600_000));

    const after = await world.loftView(db, ana);
    expect(after.here.map((p) => p.id)).toContain(gifted.id);
    expect(after.inbox.some((l) => l.letter.body === "Hola Ana, la niebla llegó." && l.letter.kind === "letter")).toBe(true);
    vi.restoreAllMocks();
  });

  it("a stray from the haunted loft can be cared for and adopted", async () => {
    const u = await createUser(db);
    const loft = await world.createLoft(db, u.userId, "Sótano", CITIES[2]);
    await world.resolveDueFlights(db, later(60_000));

    const v = await world.loftView(db, loft);
    const stray = v.here.find((p) => p.state === "stray")!;
    expect(stray).toBeTruthy();
    expect(v.inbox[0].letter.kind).toBe("stray");

    expect(await world.careForStray(db, loft, stray.id)).toBe("cared");
    await new Promise((r) => setTimeout(r, 60)); // cooldown at this time scale is ~36 ms
    expect(await world.careForStray(db, loft, stray.id)).toBe("cared");
    await new Promise((r) => setTimeout(r, 60));
    expect(await world.careForStray(db, loft, stray.id)).toBe("adopted");

    const adopted = (await world.loftView(db, loft)).here.find((p) => p.id === stray.id)!;
    expect(adopted.homeLoftId).toBe(loft.id);
    expect(adopted.state).toBe("home");
  });

  it("finds world cities as you type, in any language", async () => {
    const { searchCities } = await import("./places");
    const bog = await searchCities(db, "bog", "es");
    expect(bog[0].name).toMatch(/Bogot/);
    expect(bog[0].sub).toContain("Colombia");
    expect((await searchCities(db, "nueva york", "en"))[0]?.country).toBe("US");
    expect((await searchCities(db, "new york", "es"))[0]?.name).toBe("Nueva York");
    expect((await searchCities(db, "munich", "pt"))[0]?.name).toBe("Munique");
    expect((await searchCities(db, "sao pa", "pt"))[0]?.name).toMatch(/São Paulo/);
    expect(await searchCities(db, "b", "en")).toEqual([]);
    expect(await searchCities(db, "%_|", "en")).toEqual([]);
  });

  it("a pigeon cannot be sent twice by two clicks at once", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const a = await createUser(db);
    const b = await createUser(db);
    const ana = await world.createLoft(db, a.userId, "Ana2", CITIES[0]);
    const leo = await world.createLoft(db, b.userId, "Leo2", CITIES[1]);
    const code = await world.makeGift(db, ana, (await world.loftView(db, ana)).here[0].id);
    await world.claimGift(db, leo, code);
    const p = (await world.loftView(db, leo)).here.find((x) => x.homeLoftId === ana.id)!;
    const results = await Promise.allSettled([world.sendPigeon(db, leo, p.id, "uno"), world.sendPigeon(db, leo, p.id, "dos")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it("blocking stops letters, and three reports silence a loft for everyone", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const mk = async (name: string, i: number) => world.createLoft(db, (await createUser(db)).userId, name, CITIES[i]);
    const troll = await mk("Troll", 3);
    const victims = [await mk("V1", 4), await mk("V2", 5), await mk("V3", 6), await mk("V4", 7)];

    // Each victim gives the troll a pigeon, so the troll can write to all of them.
    for (const v of victims) {
      const code = await world.makeGift(db, v, (await world.loftView(db, v)).here.find((p) => p.homeLoftId === v.id)!.id);
      await world.claimGift(db, troll, code);
    }
    const send = async (to: (typeof victims)[number], text: string) => {
      const p = (await world.loftView(db, troll)).here.find((x) => x.homeLoftId === to.id && x.state === "away")!;
      await world.sendPigeon(db, troll, p.id, text);
      await world.resolveDueFlights(db, later(48 * 3_600_000));
    };
    const lettersFromTroll = async (v: (typeof victims)[number]) =>
      (await world.loftView(db, v)).inbox.filter((l) => l.letter.fromLoftId === troll.id);

    await send(victims[0], "feo 1");
    const first = (await lettersFromTroll(victims[0]))[0];
    expect(first.letter.body).toBe("feo 1");

    // The haunted loft and your own letters cannot be blocked.
    const haunted = (await world.loftView(db, victims[0])).inbox.find((l) => l.from?.userId === null);
    if (haunted) await expect(world.blockSender(db, victims[0], haunted.letter.id)).rejects.toThrow(/cantBlock/);

    await world.blockSender(db, victims[0], first.letter.id);
    expect(await lettersFromTroll(victims[0])).toHaveLength(0); // hidden from the inbox

    // Three different lofts report: the troll is silenced, even for a loft that never blocked it.
    for (const v of victims.slice(1, 3)) {
      await send(v, "feo");
      await world.reportSender(db, v, (await lettersFromTroll(v))[0].letter.id);
    }
    // A blocked sender's letter is hidden from the inbox but can still be reported.
    await world.reportSender(db, victims[0], first.letter.id);

    await send(victims[3], "feo 4");
    expect(await lettersFromTroll(victims[3])).toHaveLength(0);
    vi.restoreAllMocks();
  });

  it("a pigeon released into the fog lands as a stray elsewhere, and the reply flies back home", async () => {
    const mk = async (name: string, i: number) => world.createLoft(db, (await createUser(db)).userId, name, CITIES[i]);
    const sender = await mk("Faro", 8);
    await expect(world.releaseToFog(db, sender, (await world.loftView(db, sender)).here[0].id, "")).rejects.toThrow(/needMessage/);

    const mine = (await world.loftView(db, sender)).here.find((p) => p.homeLoftId === sender.id)!;
    await world.releaseToFog(db, sender, mine.id, "¿Hay alguien ahí?");
    await world.resolveDueFlights(db, later(48 * 3_600_000));

    // Find where it landed: some other loft now holds it as a stray, with the letter.
    const { pigeons: P, letters: Lt } = await import("./schema");
    const { eq } = await import("drizzle-orm");
    const [landed] = await db.select().from(P).where(eq(P.id, mine.id));
    expect(landed.state).toBe("stray");
    expect(landed.currentLoftId).not.toBe(sender.id);
    const [letter] = await db.select().from(Lt).where(eq(Lt.pigeonId, mine.id));
    expect(letter.body).toBe("¿Hay alguien ahí?");

    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const { lofts: Lo } = await import("./schema");
    const [finder] = await db.select().from(Lo).where(eq(Lo.id, landed.currentLoftId!));
    await world.sendPigeon(db, finder, mine.id, "Sí. Aquí también hay niebla.");
    await world.resolveDueFlights(db, later(96 * 3_600_000));
    const back = await world.loftView(db, sender);
    expect(back.here.map((p) => p.id)).toContain(mine.id);
    expect(back.inbox.some((l) => l.letter.body === "Sí. Aquí también hay niebla.")).toBe(true);
    vi.restoreAllMocks();
  });

  it("landing a flight twice does nothing the second time", async () => {
    const before = (await db.execute("select count(*)::int as n from letters" as never)) as unknown;
    await world.resolveDueFlights(db, later(3_600_000));
    const afterRows = (await db.execute("select count(*)::int as n from letters" as never)) as unknown;
    expect(JSON.stringify(afterRows)).toBe(JSON.stringify(before));
  });
});
