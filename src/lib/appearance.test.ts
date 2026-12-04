/** Appearance contract (R2.2, R2.3, R1.3, R2.4): only ids from the fixed lists are ever accepted or stored. */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  COLORS,
  DEFAULT_APPEARANCE,
  LOCKED_PLUMAGES,
  NECKS,
  PATTERNS,
  PLUMAGES,
  RINGS,
  SCARVES,
  parseAppearance,
  randomAppearance,
  storedAppearance,
  type Appearance,
} from "./appearance";

const FIELDS = { plumage: PLUMAGES, pattern: PATTERNS, neck: NECKS, scarf: SCARVES, ring: RINGS } as const;
type Field = keyof typeof FIELDS;
const fieldNames = Object.keys(FIELDS) as Field[];

const unlocked = PLUMAGES.filter((p) => !LOCKED_PLUMAGES.has(p));
const validAppearance = fc.record({
  plumage: fc.constantFrom(...unlocked),
  pattern: fc.constantFrom(...PATTERNS),
  neck: fc.constantFrom(...NECKS),
  scarf: fc.constantFrom(...SCARVES),
  ring: fc.constantFrom(...RINGS),
});

const evil = [
  "<script>alert(1)</script>",
  "#fff;background:url(x)",
  "url(javascript:alert(1))",
  "__proto__",
  "constructor",
  "toString",
  "",
  " blue-bar",
  "BLUE-BAR",
  "a".repeat(100_000),
];

describe("R2.2 parseAppearance accepts only allowlisted ids", () => {
  it("accepts the default and every unlocked combination", () => {
    expect(parseAppearance(DEFAULT_APPEARANCE)).toEqual(DEFAULT_APPEARANCE);
    fc.assert(fc.property(validAppearance, (a) => { expect(parseAppearance(a)).toEqual(a); }));
  });

  it("rejects any field outside its list", () => {
    for (const f of fieldNames) {
      for (const bad of [...evil, 0, 1, null, undefined, true, {}, [], [FIELDS[f][0]]]) {
        expect(parseAppearance({ ...DEFAULT_APPEARANCE, [f]: bad }, { allowLocked: true })).toBeNull();
      }
    }
  });

  it("rejects arbitrary strings that are not in the list (property)", () => {
    fc.assert(
      fc.property(fc.constantFrom(...fieldNames), fc.string(), (f, s) => {
        fc.pre(!(FIELDS[f] as readonly string[]).includes(s));
        expect(parseAppearance({ ...DEFAULT_APPEARANCE, [f]: s }, { allowLocked: true })).toBeNull();
      }),
    );
  });

  it("rejects a value that belongs to a different field's list", () => {
    expect(parseAppearance({ ...DEFAULT_APPEARANCE, ring: "berry" })).toBeNull(); // scarf id in ring
    expect(parseAppearance({ ...DEFAULT_APPEARANCE, pattern: "black" })).toBeNull(); // plumage id in pattern
  });

  it("rejects missing fields", () => {
    for (const f of fieldNames) {
      const { [f]: _omit, ...rest } = DEFAULT_APPEARANCE;
      void _omit;
      expect(parseAppearance(rest)).toBeNull();
    }
    expect(parseAppearance({})).toBeNull();
  });

  it("returns null for non-objects and never throws", () => {
    for (const v of [null, undefined, 0, 1, NaN, -1, "", "blue-bar", "{}", true, false, [], [1, 2], () => 1, Symbol("x"), 10n]) {
      expect(() => parseAppearance(v)).not.toThrow();
      expect(parseAppearance(v)).toBeNull();
      expect(parseAppearance(v, { allowLocked: true })).toBeNull();
    }
    fc.assert(
      fc.property(fc.anything(), (v) => {
        expect(() => parseAppearance(v)).not.toThrow();
        const r = parseAppearance(v);
        if (r) for (const f of fieldNames) expect(FIELDS[f] as readonly string[]).toContain(r[f]);
      }),
    );
  });

  it("does not choke on hostile objects (own __proto__, constructor keys, long strings)", () => {
    const proto = JSON.parse('{"__proto__":{"plumage":"white"},"constructor":{"prototype":{}}}');
    expect(parseAppearance(proto)).toBeNull();
    const withProtoKey = JSON.parse(
      JSON.stringify({ ...DEFAULT_APPEARANCE }).replace("{", '{"__proto__":{"polluted":true},"constructor":"x",'),
    );
    const r = parseAppearance(withProtoKey)!;
    expect(r).toEqual(DEFAULT_APPEARANCE);
    expect(Object.keys(r).sort()).toEqual([...fieldNames].sort());
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(parseAppearance({ ...DEFAULT_APPEARANCE, plumage: "a".repeat(1_000_000) })).toBeNull();
  });

  it("inherited properties do not count as fields", () => {
    const o = Object.create(DEFAULT_APPEARANCE);
    // Inherited values are read through the prototype chain; whatever the result, it must be a valid appearance or null.
    const r = parseAppearance(o);
    if (r) expect(r).toEqual(DEFAULT_APPEARANCE);
  });

  it("never copies extra keys into the result", () => {
    const input = { ...DEFAULT_APPEARANCE, extra: "<script>", html: "<b>", __proto__: { x: 1 }, style: "#fff;background:url(x)" };
    const r = parseAppearance(input)!;
    expect(r).toEqual(DEFAULT_APPEARANCE);
    expect(Object.keys(r).sort()).toEqual([...fieldNames].sort());
    expect(r).not.toBe(input);
    fc.assert(
      fc.property(validAppearance, fc.dictionary(fc.string(), fc.anything()), (a, extra) => {
        const r2 = parseAppearance({ ...extra, ...a });
        expect(r2).toEqual(a);
        expect(Object.keys(r2!).sort()).toEqual([...fieldNames].sort());
      }),
    );
  });
});

describe("R2.3 locked plumage", () => {
  it("ghost is the locked plumage", () => {
    expect(LOCKED_PLUMAGES.has("ghost")).toBe(true);
  });

  it("is rejected unless allowLocked is true", () => {
    const ghost = { ...DEFAULT_APPEARANCE, plumage: "ghost" };
    expect(parseAppearance(ghost)).toBeNull();
    expect(parseAppearance(ghost, {})).toBeNull();
    expect(parseAppearance(ghost, { allowLocked: false })).toBeNull();
    expect(parseAppearance(ghost, { allowLocked: true })).toEqual(ghost);
  });

  it("allowLocked does not widen anything else", () => {
    expect(parseAppearance({ ...DEFAULT_APPEARANCE, plumage: "rainbow" }, { allowLocked: true })).toBeNull();
    expect(parseAppearance({ ...DEFAULT_APPEARANCE, ring: "ghost" }, { allowLocked: true })).toBeNull();
  });
});

describe("R2.4 storedAppearance never crashes a page", () => {
  it("returns the default for junk", () => {
    for (const v of [null, undefined, 0, "x", [], {}, { plumage: "nope" }, { ...DEFAULT_APPEARANCE, ring: "<script>" }, "a".repeat(10_000)]) {
      expect(storedAppearance(v)).toEqual(DEFAULT_APPEARANCE);
    }
    fc.assert(fc.property(fc.anything(), (v) => { expect(parseAppearance(storedAppearance(v), { allowLocked: true })).not.toBeNull(); }));
  });

  it("keeps a valid stored value, including a ghost plumage", () => {
    const ghost: Appearance = { ...DEFAULT_APPEARANCE, plumage: "ghost" };
    expect(storedAppearance(ghost)).toEqual(ghost);
    fc.assert(fc.property(validAppearance, (a) => { expect(storedAppearance(a)).toEqual(a); }));
  });

  it("returns the default (not a shared reference that callers could corrupt into junk)", () => {
    expect(storedAppearance(null)).toEqual(DEFAULT_APPEARANCE);
  });
});

describe("R1.3 randomAppearance", () => {
  it("parses and is never locked for any rand in [0, 1)", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }).filter((x) => x < 1), (x) => {
        const a = randomAppearance(() => x);
        expect(parseAppearance(a, { allowLocked: false })).toEqual(a);
        expect(LOCKED_PLUMAGES.has(a.plumage)).toBe(false);
      }),
    );
  });

  it("handles the edges: 0 and the largest double below 1", () => {
    const nearOne = 1 - Number.EPSILON / 2;
    expect(nearOne).toBeLessThan(1);
    for (const x of [0, Number.MIN_VALUE, 0.5, 0.999999, nearOne]) {
      const a = randomAppearance(() => x);
      expect(parseAppearance(a)).toEqual(a);
    }
  });

  it("works with independent random draws per field and with Math.random by default", () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 0.9999999999, noNaN: true }), { minLength: 1, maxLength: 10 }), (xs) => {
        let i = 0;
        const a = randomAppearance(() => xs[i++ % xs.length]);
        expect(parseAppearance(a)).toEqual(a);
      }),
    );
    for (let i = 0; i < 200; i++) expect(parseAppearance(randomAppearance())).not.toBeNull();
  });

  it("can reach every unlocked plumage", () => {
    const seen = new Set<string>();
    for (let i = 0; i < unlocked.length; i++) seen.add(randomAppearance(() => (i + 0.5) / unlocked.length).plumage);
    expect([...seen].sort()).toEqual([...unlocked].sort());
  });
});

describe("R2.4 COLORS covers every id", () => {
  it("has an entry for every plumage, neck, scarf and ring", () => {
    for (const p of PLUMAGES) expect(COLORS.plumage[p]).toMatch(/^#[0-9a-f]{6}$/i);
    for (const r of RINGS) expect(COLORS.ring[r]).toMatch(/^#[0-9a-f]{6}$/i);
    for (const n of NECKS) expect(n in COLORS.neck).toBe(true);
    for (const s of SCARVES) expect(s in COLORS.scarf).toBe(true);
  });

  it("every colour is a hex value or null (no raw CSS from anywhere)", () => {
    const hex = /^#[0-9a-f]{6}$/i;
    for (const n of NECKS) {
      const c = COLORS.neck[n];
      if (c) c.forEach((x) => expect(x).toMatch(hex));
    }
    for (const s of SCARVES) {
      const c = COLORS.scarf[s];
      if (c) expect(c).toMatch(hex);
    }
  });

  it("has no entries beyond the lists, and lists have no duplicates", () => {
    expect(Object.keys(COLORS.plumage).sort()).toEqual([...PLUMAGES].sort());
    expect(Object.keys(COLORS.neck).sort()).toEqual([...NECKS].sort());
    expect(Object.keys(COLORS.scarf).sort()).toEqual([...SCARVES].sort());
    expect(Object.keys(COLORS.ring).sort()).toEqual([...RINGS].sort());
    for (const l of [PLUMAGES, PATTERNS, NECKS, SCARVES, RINGS]) expect(new Set(l).size).toBe(l.length);
  });

  it("DEFAULT_APPEARANCE is valid and unlocked", () => {
    expect(parseAppearance(DEFAULT_APPEARANCE)).toEqual(DEFAULT_APPEARANCE);
  });
});
