import { cookies, headers } from "next/headers";
import { DICTS, fromAcceptLanguage, isLocale, LOCALE_COOKIE, type Locale } from "./i18n";

/** Cookie choice first, then the browser's Accept-Language, then English. */
export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  return fromAcceptLanguage((await headers()).get("accept-language"));
}

export async function getDict() {
  const locale = await getLocale();
  return { locale, t: DICTS[locale] };
}
