"use client";

import { useState } from "react";
import { COLORS, LOCKED_PLUMAGES, NECKS, PATTERNS, PLUMAGES, RINGS, SCARVES, type Appearance } from "@/lib/appearance";
import { DICTS, type Locale } from "@/lib/i18n";
import { paintAction } from "../actions";
import { Dove } from "./dove";

type Group = "plumage" | "pattern" | "neck" | "scarf" | "ring";

export function Painter({ pigeon, ghostUnlocked, locale, onClose }: { pigeon: { id: string; name: string; appearance: Appearance }; ghostUnlocked: boolean; locale: Locale; onClose: () => void }) {
  const t = DICTS[locale];
  const h = t.house;
  const [look, setLook] = useState<Appearance>(pigeon.appearance);
  const lists: { group: Group; label: string; values: readonly string[] }[] = [
    { group: "plumage", label: h.gPlumage, values: PLUMAGES },
    { group: "pattern", label: h.gPattern, values: PATTERNS },
    { group: "neck", label: h.gNeck, values: NECKS },
    { group: "scarf", label: h.gScarf, values: SCARVES },
    { group: "ring", label: h.gRing, values: RINGS },
  ];
  const swatch = (group: Group, v: string): string | null => {
    if (group === "plumage") return COLORS.plumage[v as keyof typeof COLORS.plumage];
    if (group === "neck") return COLORS.neck[v as keyof typeof COLORS.neck]?.[0] ?? null;
    if (group === "scarf") return COLORS.scarf[v as keyof typeof COLORS.scarf];
    if (group === "ring") return COLORS.ring[v as keyof typeof COLORS.ring];
    return null;
  };
  return (
    <div className="fh-modal" role="dialog" aria-modal="true" aria-label={h.paintTitle(pigeon.name)} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form action={paintAction} className="fh-paper fh-painter">
        <h2 className="fh-serif">{h.paintTitle(pigeon.name)}</h2>
        <div className="fh-paint-preview">
          <Dove appearance={look} className="fh-paint-dove" glow={look.plumage === "ghost"} />
        </div>
        <input type="hidden" name="pigeon" value={pigeon.id} />
        {lists.map(({ group, label, values }) => (
          <fieldset key={group} className="fh-swatches">
            <legend>{label}</legend>
            {values.map((v) => {
              const locked = group === "plumage" && LOCKED_PLUMAGES.has(v as never) && !ghostUnlocked;
              const name = (h.opt[group] as Record<string, string>)[v] ?? v;
              const c = swatch(group, v);
              return (
                <button
                  key={v}
                  type="button"
                  disabled={locked}
                  aria-pressed={look[group] === v}
                  title={locked ? `${name}: ${h.lockedHint}` : name}
                  className="fh-swatch"
                  onClick={() => setLook((l) => ({ ...l, [group]: v }))}
                >
                  <span className="fh-chip" style={c ? { background: c } : undefined} data-none={c ? undefined : "1"} />
                  <span>{name}{locked ? ` (${h.locked})` : ""}</span>
                </button>
              );
            })}
          </fieldset>
        ))}
        {!ghostUnlocked ? <p className="fh-hint">{h.lockedHint}</p> : null}
        {(Object.keys(look) as Group[]).map((k) => (
          <input key={k} type="hidden" name={k} value={look[k]} />
        ))}
        <div className="fh-row">
          <button type="submit" className="fh-btn fh-btn-primary">{h.save}</button>
          <button type="button" className="fh-btn" onClick={onClose}>{t.cancel}</button>
        </div>
      </form>
    </div>
  );
}
