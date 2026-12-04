import { getDb } from "@/lib/db";
import { isLocale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { searchCities } from "@/lib/places";

export const dynamic = "force-dynamic";

/** GET /api/cities?q=bog → up to 8 matching cities in the reader's language. */
export async function GET(req: Request) {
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
