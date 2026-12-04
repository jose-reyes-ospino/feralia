import { clientIp } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isLocale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { searchCities } from "@/lib/places";

export const dynamic = "force-dynamic";

/**
 * Typing fires one request per pause, so 120 a minute is plenty for a person.
 * Kept in memory per server instance: cheap, and enough to stop a single script hammering the database.
 */
const WINDOW_MS = 60_000;
const LIMIT = 120;
const hits = new Map<string, { n: number; reset: number }>();

function allowed(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    if (hits.size > 10_000) hits.clear();
    hits.set(ip, { n: 1, reset: now + WINDOW_MS });
    return true;
  }
  h.n += 1;
  return h.n <= LIMIT;
}

/** GET /api/cities?q=bog → up to 8 matching cities in the reader's language. */
export async function GET(req: Request) {
  if (!allowed(await clientIp())) return Response.json({ results: [] }, { status: 429 });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").slice(0, 60);
  const lang = url.searchParams.get("lang");
  const locale = isLocale(lang) ? lang : await getLocale();
  const results = await searchCities(await getDb(), q, locale);
  return Response.json(
    { results: results.map(({ id, name, sub }) => ({ id, name, sub })) },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
