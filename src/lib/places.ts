import { eq, inArray, sql } from "drizzle-orm";
import { cityByCode } from "./cities";
import type { DB } from "./db";
import type { Locale } from "./i18n";
import { cities } from "./schema";

type CityRow = typeof cities.$inferSelect;

export interface Place {
  id: string;
  name: string;
  /** Region and country, for telling apart cities with the same name. */
  sub: string;
  country: string;
  lat: number;
  lon: number;
}

/** Lowercase without accents, like the stored search column. */
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

const regionNames = new Map<Locale, Intl.DisplayNames>();
export function countryName(code: string, locale: Locale): string {
  if (!regionNames.has(locale)) regionNames.set(locale, new Intl.DisplayNames([locale], { type: "region" }));
  try {
    return regionNames.get(locale)!.of(code) ?? code;
  } catch {
    return code;
  }
}

function toPlace(c: CityRow, locale: Locale): Place {
  const local = { en: c.nameEn, es: c.nameEs, pt: c.namePt }[locale];
  const name = local || c.name;
  const country = countryName(c.country, locale);
  return {
    id: String(c.id),
    name,
    sub: c.admin1 && c.admin1 !== name ? `${c.admin1}, ${country}` : country,
    country: c.country,
    lat: c.lat,
    lon: c.lon,
  };
}

/** Typeahead: any name of the city starting with what was typed, biggest cities first. */
export async function searchCities(db: DB, raw: string, locale: Locale, limit = 8): Promise<Place[]> {
  const q = fold(raw).replace(/[|%_\\]/g, "");
  if (q.length < 2) return [];
  const rows = await db
    .select()
    .from(cities)
    .where(sql`${cities.search} like ${"%|" + q + "%"}`)
    .orderBy(sql`(${cities.search} like ${"|" + q + "%"}) desc`, sql`${cities.population} desc`)
    .limit(limit);
  return rows.map((r) => toPlace(r, locale));
}

export async function getCity(db: DB, id: string, locale: Locale): Promise<Place | null> {
  if (!/^\d+$/.test(id)) return null;
  const [row] = await db.select().from(cities).where(eq(cities.id, Number(id))).limit(1);
  return row ? toPlace(row, locale) : null;
}

/**
 * Names for the cities stored on lofts. Lofts made before the world list used a
 * three-letter code; those still resolve through the old list.
 */
export async function placesById(db: DB, ids: string[], locale: Locale): Promise<Map<string, Place>> {
  const out = new Map<string, Place>();
  const numeric = [...new Set(ids.filter((id) => /^\d+$/.test(id)))].map(Number);
  if (numeric.length) {
    for (const r of await db.select().from(cities).where(inArray(cities.id, numeric))) out.set(String(r.id), toPlace(r, locale));
  }
  for (const id of ids) {
    const legacy = !out.has(id) && cityByCode(id);
    if (legacy) {
      const name = (locale === "es" ? legacy.name : legacy[locale]) ?? legacy.name;
      out.set(id, { id, name, sub: "", country: id, lat: legacy.lat, lon: legacy.lon });
    }
  }
  return out;
}
