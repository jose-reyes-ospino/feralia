import { describe, expect, it } from "vitest";
import { CITIES } from "./cities";
import { canCare, cleanMessage, decideOutcome, distanceKm, fade, flightMs, isNight, MIN_FLIGHT_MS, ring } from "./game";
import { PHRASE_WORDS } from "./words";

const bog = CITIES.find((c) => c.code === "BOG")!;
const mde = CITIES.find((c) => c.code === "MDE")!;

describe("flight time", () => {
  it("Bogotá to Medellín is about 240 km and a few hours at 70 km/h", () => {
    const km = distanceKm(bog, mde);
    expect(km).toBeGreaterThan(200);
    expect(km).toBeLessThan(260);
    const hours = flightMs(km) / 3_600_000;
    expect(hours).toBeGreaterThan(3);
    expect(hours).toBeLessThan(4);
  });

  it("time scale speeds it up but never below the minimum", () => {
    expect(flightMs(240, 60)).toBeLessThan(flightMs(240));
    expect(flightMs(1, 10_000)).toBe(MIN_FLIGHT_MS);
  });
});

describe("outcomes", () => {
  it("night flights get lost more often", () => {
    expect(decideOutcome(0.1, false)).toBe("raven");
    expect(decideOutcome(0.1, true)).toBe("lost");
    expect(decideOutcome(0.9, true)).toBe("arrive");
  });

  it("detects night from longitude", () => {
    expect(isNight(0, new Date("2026-12-04T23:00:00Z"))).toBe(true);
    expect(isNight(0, new Date("2026-12-04T12:00:00Z"))).toBe(false);
    // 17:00 UTC is midday in Bogotá (UTC-5).
    expect(isNight(bog.lon, new Date("2026-12-04T17:00:00Z"))).toBe(false);
  });
});

describe("small rules", () => {
  it("fades some letters but keeps spaces", () => {
    const out = fade("hola mundo", () => 0);
    expect(out).toBe("···· ·····");
  });

  it("builds a leg ring from city and id", () => {
    expect(ring("BOG", "ab12cd34-0000-0000-0000-000000000000")).toBe("BOG-AB12");
  });

  it("caps and cleans messages", () => {
    expect(cleanMessage("  hola\n\nmundo ")).toBe("hola mundo");
    expect(cleanMessage("x".repeat(500))).toHaveLength(140);
  });

  it("care has a cooldown", () => {
    const now = new Date("2026-12-04T12:00:00Z");
    expect(canCare(null, now)).toBe(true);
    expect(canCare(new Date("2026-12-04T11:30:00Z"), now)).toBe(false);
    expect(canCare(new Date("2026-12-04T10:59:00Z"), now)).toBe(true);
  });

  it("has enough unique phrase words", () => {
    expect(PHRASE_WORDS.length).toBeGreaterThan(150);
    expect(PHRASE_WORDS.every((w) => /^[a-z]+$/.test(w))).toBe(true);
  });
});
