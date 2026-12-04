"use client";

import { useEffect, useRef } from "react";
import { DICTS, type Locale } from "@/lib/i18n";
import { DEFAULT_APPEARANCE } from "@/lib/appearance";
import { blockAction, readAction, reportAction, sendAction } from "../actions";
import { Dove } from "./dove";
import type { SceneLetter } from "./house-scene";

export function Arrival({ letter, locale, messageMax, onClose }: { letter: SceneLetter; locale: Locale; messageMax: number; onClose: () => void }) {
  const t = DICTS[locale];
  const h = t.house;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const p = letter.pigeon;
  const title = letter.kind === "letter" ? h.titleLetter(p?.name ?? t.someone) : letter.kind === "stray" ? h.titleStray : letter.kind === "ghost" ? h.titleGhost : h.titleRaven;
  const ghostLook = { ...DEFAULT_APPEARANCE, plumage: "ghost" as const, pattern: "none" as const };
  return (
    <div className="fh-modal" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="fh-arrival" ref={ref} tabIndex={-1}>
        <section className="fh-arrival-left" aria-hidden={p ? undefined : true}>
          <h2 className="fh-serif fh-arrival-title">{title}</h2>
          <div className="fh-landing">
            <Dove appearance={p?.appearance ?? ghostLook} className="fh-big-dove" glow={!p || p.appearance.plumage === "ghost"} />
            <span className="fh-env" />
          </div>
          {p ? (
            <div className="fh-plate fh-serif">
              <b>{p.name}</b>
              <small>
                {h.ring} {p.ring}
              </small>
            </div>
          ) : null}
        </section>
        <section className="fh-arrival-right">
          <div className="fh-letter">
            <span className="fh-stamp">{t.stamp[letter.kind]}</span>
            <p className="fh-letter-body fh-serif">{letter.body}</p>
            <p className="fh-signature fh-serif">{letter.from}</p>
            <p className="fh-meta">
              {letter.route} · {letter.when}
            </p>
            <span className="fh-wax" aria-hidden="true" />
          </div>
          {letter.canReply && p ? (
            <form action={sendAction} className="fh-form">
              <input type="hidden" name="pigeon" value={p.id} />
              <textarea name="message" required maxLength={messageMax} rows={3} placeholder={t.writeTo(p.name)} aria-label={h.message} />
              <small className="fh-hint">{t.privacyHint}</small>
              <button type="submit" className="fh-btn fh-btn-primary">{h.replyWith(p.name)}</button>
            </form>
          ) : null}
          <div className="fh-row">
            <form action={readAction}>
              <input type="hidden" name="letter" value={letter.id} />
              <button type="submit" className="fh-btn">{h.keep}</button>
            </form>
            {letter.canBlock ? (
              <>
                <form action={blockAction}>
                  <input type="hidden" name="letter" value={letter.id} />
                  <button type="submit" className="fh-btn fh-btn-small">{t.block}</button>
                </form>
                <form action={reportAction}>
                  <input type="hidden" name="letter" value={letter.id} />
                  <button type="submit" className="fh-btn fh-btn-small">{t.report}</button>
                </form>
              </>
            ) : null}
            <button type="button" className="fh-btn fh-btn-small" onClick={onClose}>{h.closeBtn}</button>
          </div>
        </section>
      </div>
    </div>
  );
}
