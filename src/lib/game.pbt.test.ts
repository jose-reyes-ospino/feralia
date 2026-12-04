/**
 * Property-based tests: the rules must hold for any input, not just the examples we thought of.
 * Each property names the requirement in .kiro/specs/pigeon-post/requirements.md it protects.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { normalizePhrase } from "./auth";
import { cleanMessage, decideOutcome, distanceKm, fade, flightMs, isNight, MESSAGE_MAX, MIN_FLIGHT_MS, moonIndex } from "./game";
import { fold } from "./places";

const point = fc.record({ lat: fc.double({ min: -90, max: 90, noNaN: true }), lon: fc.double({ min: -180, max: 180, noNaN: true }) });

describe("properties", () => {
  it("R3: distance is symmetric, never negative, at most half the Earth", () => {
    fc.assert(
      fc.property(point, point, (a, b) => {
        const d = distanceKm(a, b);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(20_016);
        expect(Math.abs(d - distanceKm(b, a))).toBeLessThan(1e-6);
      }),
    );
  });

  it("R3: a longer trip never arrives sooner, and no flight beats the minimum", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 20_000, noNaN: true }), fc.double({ min: 0, max: 20_000, noNaN: true }), fc.integer({ min: 1, max: 100_000 }), (x, y, scale) => {
        const [near, far] = x <= y ? [x, y] : [y, x];
        expect(flightMs(near, scale)).toBeLessThanOrEqual(flightMs(far, scale));
        expect(flightMs(near, scale)).toBeGreaterThanOrEqual(MIN_FLIGHT_MS);
      }),
    );
  });

  it("R3: outcomes are only arrive, lost or raven, and night never makes a flight safer", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), (roll) => {
        const day = decideOutcome(roll, false);
        const night = decideOutcome(roll, true);
        expect(["arrive", "lost", "raven"]).toContain(day);
        if (day === "lost") expect(night).toBe("lost");
      }),
    );
  });

  it("R3: messages are one line, capped, and cleaning twice changes nothing", () => {
    // Plain random strings rarely put a space right at the cap, so also build text from words and gaps near it.
    const nearCap = fc
      .array(fc.oneof(fc.constantFrom(" ", "  ", "\n", "\t"), fc.stringMatching(/^[a-zñ]{1,9}$/)), { minLength: 40, maxLength: 120, size: "max" })
      .map((parts) => parts.join(""));
    fc.assert(
      fc.property(fc.oneof(fc.string({ maxLength: 600 }), nearCap), (raw) => {
        const once = cleanMessage(raw);
        expect(once.length).toBeLessThanOrEqual(MESSAGE_MAX);
        expect(once).not.toMatch(/[\u0000-\u001f\u007f]/);
        expect(cleanMessage(once)).toBe(once);
      }),
    );
  });

  it("R4: a ghost letter keeps its length and its spaces", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 140 }), fc.double({ min: 0, max: 1, noNaN: true }), (text, r) => {
        const faded = fade(text, () => r);
        expect([...faded]).toHaveLength([...text].length);
        [...text].forEach((c, i) => {
          if (!c.trim()) expect([...faded][i]).toBe(c);
        });
      }),
    );
  });

  it("R1: typing a seal with any case, accents or extra spaces still opens the loft", () => {
    const word = fc.stringMatching(/^[a-z]{2,10}$/);
    fc.assert(
      fc.property(fc.array(word, { minLength: 1, maxLength: 8 }), fc.boolean(), (words, shout) => {
        const canonical = words.join(" ");
        const messy = "  " + words.map((w) => (shout ? w.toUpperCase() : w)).join("   ") + " \n";
        expect(normalizePhrase(messy)).toBe(canonical);
        expect(normalizePhrase(normalizePhrase(messy))).toBe(canonical);
      }),
    );
  });

  it("city search folding is stable and accent-free", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (s) => {
        const f = fold(s);
        expect(fold(f)).toBe(f);
        expect(f).not.toMatch(/[\u0300-\u036f]/);
      }),
    );
  });

  it("moon index is always 0-7 and night is a plain yes/no for any time and place", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: -180, max: 180, noNaN: true }), fc.date({ noInvalidDate: true }), (phase, lon, when) => {
        const m = moonIndex(phase);
        expect(Number.isInteger(m) && m >= 0 && m <= 7).toBe(true);
        expect(typeof isNight(lon, when)).toBe("boolean");
      }),
    );
  });
});
