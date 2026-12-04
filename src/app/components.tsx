import { createLoftAction, setLocaleAction } from "./actions";
import { CityPicker } from "./city-picker";
import { LOCALE_NAMES, LOCALES, type Dict, type Locale } from "@/lib/i18n";

export { Pigeon } from "./pigeon";

export function Title({ t }: { t: Dict }) {
  return (
    <div className="brandmark">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/feralia-sello-contraste.svg" alt="" className="seal" width={76} height={76} />
      <h1 className="neon">
        {t.title[0]}
        <span>{t.title[1]}</span>
      </h1>
    </div>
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
  return (
    <form action={createLoftAction} className="stack">
      {gift && <input type="hidden" name="gift" value={gift} />}
      <label>
        {t.loftNameLabel}
        <input name="name" maxLength={40} placeholder={t.loftNamePlaceholder} required />
      </label>
      <label>
        {t.cityLabel}
        <CityPicker locale={locale} placeholder={t.cityPlaceholder} none={t.cityNone} mustPick={t.cityMustPick} />
      </label>
      <button className="go" type="submit">
        {t.lightLantern}
      </button>
      <p className="muted">{t.noEmail}</p>
    </form>
  );
}
