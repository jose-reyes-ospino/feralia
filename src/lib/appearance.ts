/**
 * How a pigeon looks. Shared contract between the database, the server actions and the UI.
 * Every value is an id from a fixed list: user input is never stored as a raw colour.
 */

export const PLUMAGES = ["blue-bar", "ash-red", "chocolate", "black", "white", "pied", "ghost"] as const;
export const PATTERNS = ["bar", "check", "none"] as const;
export const NECKS = ["green-lilac", "bronze", "copper", "none"] as const;
export const SCARVES = ["berry", "pumpkin", "moss", "night", "none"] as const;
export const RINGS = ["brass", "silver", "red", "green"] as const;

export type Plumage = (typeof PLUMAGES)[number];
export type Pattern = (typeof PATTERNS)[number];
export type Neck = (typeof NECKS)[number];
export type Scarf = (typeof SCARVES)[number];
export type Ring = (typeof RINGS)[number];

export interface Appearance {
  plumage: Plumage;
  pattern: Pattern;
  neck: Neck;
  scarf: Scarf;
  ring: Ring;
}

/** Plumages that must be earned. "ghost": adopt a stray under a full moon. */
export const LOCKED_PLUMAGES: ReadonlySet<Plumage> = new Set(["ghost"]);

export const DEFAULT_APPEARANCE: Appearance = { plumage: "blue-bar", pattern: "bar", neck: "green-lilac", scarf: "none", ring: "brass" };

/** Display colours, used only by the UI. */
export const COLORS = {
  plumage: { "blue-bar": "#8f98a6", "ash-red": "#c9a08a", chocolate: "#7a5a48", black: "#3a3a42", white: "#ece7df", pied: "#9aa2ad", ghost: "#dfe9ff" },
  neck: { "green-lilac": ["#4f8f6a", "#7a5a9a"], bronze: ["#a8783a", "#6e4a2a"], copper: ["#c46a3a", "#7d3a4a"], none: null },
  scarf: { berry: "#b5546b", pumpkin: "#d9692f", moss: "#5f7d4e", night: "#3b2a52", none: null },
  ring: { brass: "#c9a24a", silver: "#c8ccd2", red: "#b8312f", green: "#4f8f6a" },
} as const satisfies {
  plumage: Record<Plumage, string>;
  neck: Record<Neck, readonly [string, string] | null>;
  scarf: Record<Scarf, string | null>;
  ring: Record<Ring, string>;
};

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

/**
 * Strict parse. Returns null for anything that is not exactly a valid appearance:
 * unknown values, missing fields, wrong types, or a locked plumage when not allowed.
 * Extra keys are ignored and never copied.
 */
export function parseAppearance(input: unknown, opts: { allowLocked?: boolean } = {}): Appearance | null {
  if (!input || typeof input !== "object") return null;
  const o = input as Record<string, unknown>;
  if (!isOneOf(PLUMAGES, o.plumage) || !isOneOf(PATTERNS, o.pattern) || !isOneOf(NECKS, o.neck) || !isOneOf(SCARVES, o.scarf) || !isOneOf(RINGS, o.ring)) {
    return null;
  }
  if (LOCKED_PLUMAGES.has(o.plumage) && !opts.allowLocked) return null;
  return { plumage: o.plumage, pattern: o.pattern, neck: o.neck, scarf: o.scarf, ring: o.ring };
}

/** Reads a stored value; anything broken falls back to the default instead of crashing a page. */
export function storedAppearance(value: unknown): Appearance {
  return parseAppearance(value, { allowLocked: true }) ?? DEFAULT_APPEARANCE;
}

/** A newly hatched pigeon: any unlocked look, chosen by `rand` (0 <= rand() < 1). */
export function randomAppearance(rand: () => number = Math.random): Appearance {
  const pick = <T,>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  return {
    plumage: pick(PLUMAGES.filter((p) => !LOCKED_PLUMAGES.has(p))),
    pattern: pick(PATTERNS),
    neck: pick(NECKS),
    scarf: pick(SCARVES),
    ring: pick(RINGS),
  };
}
