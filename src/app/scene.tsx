"use client";

import { useEffect, useMemo, useState } from "react";
import { Pigeon } from "./pigeon";

export interface ScenePigeon {
  id: string;
  name: string;
  stray: boolean;
  ghost: boolean;
}
export interface SceneFlight {
  id: string;
  label: string;
  departed: string;
  arrives: string;
}
export interface SceneArrival {
  id: string;
  kind: string;
  body: string;
  from: string;
}
export interface SceneText {
  arrivedStray: string;
  arrivedGhost: string;
  arrivedLetter: string;
  readIt: string;
  close: string;
  tapPigeon: string;
}

/** Perches on the loft: roof ridge, two ledges, the sill. Percent of the scene box. */
const PERCHES = [
  [44, 47], [56, 47], [38, 57], [50, 55], [62, 57],
  [33, 70], [42, 71], [58, 71], [67, 70], [50, 84], [27, 84], [73, 84],
];

const SEEN_KEY = "palomar_seen_letters";

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * The loft at night. Pigeons at home sit on the loft; flights cross the sky by real progress;
 * an unread arrival swoops in once and shows its letter.
 */
export function Scene({ pigeons, flights, arrivals, incoming, text }: { pigeons: ScenePigeon[]; flights: SceneFlight[]; arrivals: SceneArrival[]; incoming: number; text: SceneText }) {
  const now = useNow();
  const [arrival, setArrival] = useState<SceneArrival | null>(null);
  const [phase, setPhase] = useState<"fly" | "card">("fly");

  // Play the first arrival this browser has not seen yet. Keyed by ids: the page refreshes
  // every few seconds and hands us a new array each time, which must not restart anything.
  const arrivalKey = arrivals.map((a) => a.id).join(",");
  useEffect(() => {
    if (arrival) return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    } catch {}
    const next = arrivals.find((a) => !seen.includes(a.id));
    if (!next) return;
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, next.id].slice(-200)));
    setArrival(next);
    setPhase(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "card" : "fly");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivalKey, arrival]);

  useEffect(() => {
    if (!arrival || phase !== "fly") return;
    const t = setTimeout(() => setPhase("card"), 2600);
    return () => clearTimeout(t);
  }, [arrival, phase]);

  const stars = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 45, d: (i % 5) * 0.7 })), []);
  const title = arrival?.kind === "ghost" ? text.arrivedGhost : arrival?.kind === "letter" ? text.arrivedLetter : text.arrivedStray;

  return (
    <div className="scene" role="img" aria-label={text.tapPigeon}>
      <div className="sky" aria-hidden>
        {stars.map((s, i) => (
          <i key={i} className="star" style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.d}s` }} />
        ))}
        <div className="moon" />
        <div className="mist m1" />
        <div className="mist m2" />
      </div>

      {/* Ambient birds far away, purely decorative. */}
      <div className="flock" aria-hidden>
        <Pigeon className="far f1" />
        <Pigeon className="far f2" />
      </div>

      {/* Real flights, placed by how far along they are. */}
      {flights.map((f) => {
        const start = new Date(f.departed).getTime();
        const end = new Date(f.arrives).getTime();
        const p = Math.min(1, Math.max(0, (now - start) / Math.max(1, end - start)));
        return (
          <div key={f.id} className="flyer" style={{ left: `${6 + p * 84}%`, top: `${30 - Math.sin(p * Math.PI) * 18}%` }} title={f.label}>
            <Pigeon className="flap" />
            <span>{f.label}</span>
          </div>
        );
      })}
      {incoming > 0 && <div className="omen">{"?".repeat(Math.min(incoming, 3))}</div>}

      <svg className="loft" viewBox="0 0 400 260" aria-hidden>
        <path d="M0 260 Q120 228 200 236 T400 226 V260Z" fill="#0b0618" />
        <path d="M96 120 L200 46 L304 120 Z" fill="#160b2a" stroke="#b026ff" strokeWidth="2" />
        <rect x="118" y="120" width="164" height="118" fill="#120822" stroke="#b026ff" strokeWidth="2" />
        <rect x="104" y="150" width="192" height="6" fill="#2a1840" />
        <rect x="104" y="190" width="192" height="6" fill="#2a1840" />
        {[150, 186, 222].map((x) => (
          <path key={x} d={`M${x} 172 v-12 a14 14 0 0 1 28 0 v12z`} fill="#05010a" stroke="#39ff14" strokeOpacity=".35" />
        ))}
        <rect x="186" y="204" width="28" height="34" fill="#05010a" stroke="#ff6a00" strokeOpacity=".6" />
        <circle cx="200" cy="96" r="9" fill="#ffb347" opacity=".85">
          <animate attributeName="opacity" values=".85;.45;.9;.6;.85" dur="3s" repeatCount="indefinite" />
        </circle>
      </svg>

      {pigeons.slice(0, PERCHES.length).map((p, i) => {
        const [x, y] = PERCHES[i];
        return (
          <a key={p.id} href={`#pigeon-${p.id}`} className={`perched${p.stray ? " stray" : ""}${p.ghost ? " ghost" : ""}`} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 4) * 0.6}s` }} title={p.name}>
            <Pigeon className={i % 2 ? "flip" : ""} />
            <small>{p.name}</small>
          </a>
        );
      })}

      {arrival && phase === "fly" && (
        <div className="swoop" aria-hidden>
          <Pigeon className="flap" />
        </div>
      )}
      {arrival && phase === "card" && (
        <div className="arrival" role="dialog" aria-label={title}>
          <span className={`stamp ${arrival.kind === "stray" ? "" : "tox"}`}>{title}</span>
          <p className="body">«{arrival.body || "…"}»</p>
          <p className="meta">{arrival.from}</p>
          <div className="row">
            <a className="btn go" href={`#letter-${arrival.id}`} onClick={() => setArrival(null)}>
              {text.readIt}
            </a>
            <button onClick={() => setArrival(null)}>{text.close}</button>
          </div>
        </div>
      )}
      <p className="tap">{text.tapPigeon}</p>
    </div>
  );
}
