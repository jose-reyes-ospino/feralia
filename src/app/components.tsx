import { createLoftAction, setLocaleAction } from "./actions";
import { CITIES, cityName } from "@/lib/cities";
import { LOCALE_NAMES, LOCALES, type Dict, type Locale } from "@/lib/i18n";

export { Pigeon } from "./pigeon";

export function Title({ t }: { t: Dict }) {
  return (
    <h1 className="neon">
      {t.title[0]} <span>{t.title[1]}</span>
    </h1>
  );
}

export function LangSwitch({ locale }: { locale: Locale }) {
  return (
    <form action={setLocaleAction} className="lang">
      {LOCALES.map((l) => (
        <button key={l} name="locale" value={l} className={l === locale ? "on" : ""} aria-pressed={l === locale}>
          {LOCALE_NAMES[l]}
        </button>
      ))}
    </form>
  );
}

/** Creates an anonymous account and a loft. With a gift code, claims the gift too. */
export function NewLoftForm({ t, locale, gift }: { t: Dict; locale: Locale; gift?: string }) {
  const cities = [...CITIES].sort((a, b) => cityName(a.code, locale).localeCompare(cityName(b.code, locale), locale));
  return (
    <form action={createLoftAction} className="stack">
      {gift && <input type="hidden" name="gift" value={gift} />}
      <label>
        {t.loftNameLabel}
        <input name="name" maxLength={40} placeholder={t.loftNamePlaceholder} required />
      </label>
      <label>
        {t.cityLabel}
        <select name="city" defaultValue="BOG" required>
          {cities.map((c) => (
            <option key={c.code} value={c.code}>
              {cityName(c.code, locale)}
            </option>
          ))}
        </select>
      </label>
      <button className="go" type="submit">
        {t.lightLantern}
      </button>
      <p className="muted">{t.noEmail}</p>
    </form>
  );
}
