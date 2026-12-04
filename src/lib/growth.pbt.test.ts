/**
 * Property tests for the growth rules of the cozy house.
 * Each property names the requirement in .kiro/specs/cozy-house/requirements.md it protects.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hatchesDue, isFullMoon, loftLevel, MAX_PIGEONS, NEST_TIERS } from "./game";

const flock = fc.integer({ min: 0, max: 40 });
const time = fc.integer({ min: 0, max: 4_000_000_000_000 }).map((t) => new Date(t));
const hours = fc.double({ min: 0.0001, max: 100, noNaN: true });
const scale = fc.double({ min: 1, max: 1_000_000, noNaN: true });
const room = fc.integer({ min: 0, max: MAX_PIGEONS });
const ms = (d: Date) => d.getTime();

describe("loftLevel (R1.2)", () => {
  it("R1.2: the tiers are 6, 9, 12 and MAX_PIGEONS is the last (R1.1: 12)", () => {
    expect([...NEST_TIERS]).toEqual([6, 9, 12]);
    expect(MAX_PIGEONS).toBe(12);
  });

  it("R1.2: the level never decreases as the flock grows", () => {
    fc.assert(
      fc.property(flock, flock, (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(loftLevel(lo).level).toBeLessThanOrEqual(loftLevel(hi).level);
        expect(loftLevel(lo).nests).toBeLessThanOrEqual(loftLevel(hi).nests);
      }),
    );
  });

  it("R1.2: nests is always one of NEST_TIERS and level is a valid 1-based tier index", () => {
    fc.assert(
      fc.property(flock, (n) => {
        const r = loftLevel(n);
        expect(NEST_TIERS as readonly number[]).toContain(r.nests);
        expect(r.level).toBeGreaterThanOrEqual(1);
        expect(r.level).toBeLessThanOrEqual(NEST_TIERS.length);
        expect(NEST_TIERS[r.level - 1]).toBe(r.nests);
      }),
    );
  });

  it("R1.1: full only when the flock reaches MAX_PIGEONS", () => {
    fc.assert(fc.property(flock, (n) => { expect(loftLevel(n).full).toBe(n >= MAX_PIGEONS); }));
  });

  it("R1.2: the flock fits in the open nests unless the loft is full", () => {
    fc.assert(
      fc.property(flock, (n) => {
        const r = loftLevel(n);
        if (!r.full) expect(n).toBeLessThan(r.nests);
        else expect(r.nests).toBe(MAX_PIGEONS);
      }),
    );
  });

  it("R1.2: the tier boundaries are exact", () => {
    expect(loftLevel(0)).toMatchObject({ level: 1, nests: 6, full: false });
    expect(loftLevel(5)).toMatchObject({ level: 1, nests: 6 });
    expect(loftLevel(6)).toMatchObject({ level: 2, nests: 9 });
    expect(loftLevel(9)).toMatchObject({ level: 3, nests: 12, full: false });
    expect(loftLevel(11)).toMatchObject({ level: 3, nests: 12, full: false });
    expect(loftLevel(12)).toMatchObject({ level: 3, nests: 12, full: true });
  });
});

describe("hatchesDue (R1.1, R1.4)", () => {
  it("R1.1: the count is within [0, room] and an integer", () => {
    fc.assert(
      fc.property(time, time, hours, scale, room, (last, now, h, s, r) => {
        const { count } = hatchesDue(last, now, h, s, r);
        expect(Number.isInteger(count)).toBe(true);
        expect(count).toBeGreaterThanOrEqual(0);
        expect(count).toBeLessThanOrEqual(r);
      }),
    );
  });

  it("R1.1: nothing hatches when now is before lastHatchAt (clock skew)", () => {
    fc.assert(
      fc.property(time, fc.integer({ min: 1, max: 1_000_000_000 }), hours, scale, room, (last, back, h, s, r) => {
        const now = new Date(ms(last) - back);
        expect(hatchesDue(last, now, h, s, r).count).toBe(0);
      }),
    );
  });

  it("R1.1: more elapsed time never hatches fewer eggs", () => {
    fc.assert(
      fc.property(time, fc.integer({ min: 0, max: 1e10 }), fc.integer({ min: 0, max: 1e10 }), hours, scale, room, (last, e1, e2, h, s, r) => {
        const [lo, hi] = e1 <= e2 ? [e1, e2] : [e2, e1];
        const a = hatchesDue(last, new Date(ms(last) + lo), h, s, r).count;
        const b = hatchesDue(last, new Date(ms(last) + hi), h, s, r).count;
        expect(a).toBeLessThanOrEqual(b);
      }),
    );
  });

  it("R1.1: nextAt is null exactly when the room is used up (count === room)", () => {
    fc.assert(
      fc.property(time, time, hours, scale, room, (last, now, h, s, r) => {
        const d = hatchesDue(last, now, h, s, r);
        expect(d.nextAt === null).toBe(d.count === r);
      }),
    );
  });

  it("R1.4: newLast never moves past now, and never before lastHatchAt when time has passed", () => {
    fc.assert(
      fc.property(time, fc.integer({ min: 0, max: 1e11 }), hours, scale, room, (last, elapsed, h, s, r) => {
        const now = new Date(ms(last) + elapsed);
        const d = hatchesDue(last, now, h, s, r);
        expect(ms(d.newLast)).toBeLessThanOrEqual(ms(now));
        expect(ms(d.newLast)).toBeGreaterThanOrEqual(ms(last));
      }),
    );
  });

  it("R1.4: newLast never after now even when now is before lastHatchAt and nothing is owed", () => {
    fc.assert(
      fc.property(time, time, hours, scale, room, (last, now, h, s, r) => {
        const d = hatchesDue(last, now, h, s, r);
        if (d.count === 0 && r > 0) expect(ms(d.newLast)).toBe(ms(last)); // timer untouched: the next egg is still on schedule
      }),
    );
  });

  it("R1.4: re-running from newLast at the same instant hatches nothing more (idempotent)", () => {
    fc.assert(
      fc.property(time, fc.integer({ min: 0, max: 1e11 }), hours, scale, room, (last, elapsed, h, s, r) => {
        const now = new Date(ms(last) + elapsed);
        const first = hatchesDue(last, now, h, s, r);
        const second = hatchesDue(first.newLast, now, h, s, r - first.count);
        expect(second.count).toBe(0);
      }),
    );
  });

  it("R1.1: a loft with no room hatches nothing and has no next egg", () => {
    fc.assert(
      fc.property(time, time, hours, scale, (last, now, h, s) => {
        const d = hatchesDue(last, now, h, s, 0);
        expect(d.count).toBe(0);
        expect(d.nextAt).toBeNull();
        expect(ms(d.newLast)).toBeLessThanOrEqual(Math.max(ms(now), ms(last)));
      }),
    );
  });

  it("R1.1: a bigger TIME_SCALE hatches at least as many eggs", () => {
    fc.assert(
      fc.property(time, fc.integer({ min: 0, max: 1e11 }), hours, scale, scale, room, (last, elapsed, h, s1, s2, r) => {
        const [lo, hi] = s1 <= s2 ? [s1, s2] : [s2, s1];
        const now = new Date(ms(last) + elapsed);
        expect(hatchesDue(last, now, h, lo, r).count).toBeLessThanOrEqual(hatchesDue(last, now, h, hi, r).count);
      }),
    );
  });

  it("R1.1: one egg per HATCH_HOURS / TIME_SCALE, nextAt one step after newLast", () => {
    const last = new Date("2026-01-01T00:00:00Z");
    const step = 3_600_000; // 8h / 8
    const d = hatchesDue(last, new Date(ms(last) + 2.5 * step), 8, 8, 5);
    expect(d.count).toBe(2);
    expect(ms(d.newLast)).toBe(ms(last) + 2 * step);
    expect(ms(d.nextAt!)).toBe(ms(last) + 3 * step);
    expect(hatchesDue(last, new Date(ms(last) + 0.99 * step), 8, 8, 5).count).toBe(0);
  });

  it("R1.1: the step has a floor so a huge TIME_SCALE cannot hatch eggs in a tight loop", () => {
    const last = new Date(0);
    expect(hatchesDue(last, new Date(500), 0.0001, 1e9, 5).count).toBe(0);
    expect(hatchesDue(last, new Date(3000), 0.0001, 1e9, 5).count).toBe(3);
  });
});

describe("isFullMoon (R2.3)", () => {
  it("R2.3: true only inside the window around 0.5", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (p) => {
        expect(isFullMoon(p)).toBe(p >= 0.45 && p <= 0.55);
      }),
    );
  });

  it("R2.3: the new moon and the quarters are not full; the middle is", () => {
    for (const p of [0, 0.25, 0.75, 0.99, 1]) expect(isFullMoon(p)).toBe(false);
    expect(isFullMoon(0.5)).toBe(true);
  });

  it("R2.3: symmetric around 0.5", () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 0.5, noNaN: true }), (d) => { expect(isFullMoon(0.5 - d)).toBe(isFullMoon(0.5 + d)); }));
  });
});
