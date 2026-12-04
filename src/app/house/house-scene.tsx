"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Appearance } from "@/lib/appearance";
import { DICTS, type Locale } from "@/lib/i18n";
import { careAction, fogAction, giftAction, sendAction, sendToFriendAction } from "../actions";
import { Arrival } from "./arrival";
import { Dove } from "./dove";
import { Painter } from "./painter";
import "./house.css";

export interface ScenePigeon { id: string; name: string; appearance: Appearance; ring: string; state: "home" | "away" | "stray"; ghost: boolean; mine: boolean; homeName: string; care: number }
export interface SceneFlight { id: string; label: string; departed: string; arrives: string; appearance: Appearance }
export interface SceneFriend { id: string; name: string; city: string }
export interface SceneLetter { id: string; kind: "letter" | "stray" | "ghost" | "raven"; body: string; from: string; route: string; when: string; unread: boolean; pigeon: { id: string; name: string; appearance: Appearance; ring: string } | null; canReply: boolean; canBlock: boolean }
export interface HouseSceneProps { locale: Locale; loftName: string; cityName: string; moon: string; night: boolean; growth: { level: number; nests: number; flock: number; nextHatchAt: string | null }; pigeons: ScenePigeon[]; flights: SceneFlight[]; incoming: number; friends: SceneFriend[]; letters: SceneLetter[]; ghostUnlocked: boolean; giftLink: string | null; adoptCare: number; messageMax: number }

const SEEN_KEY = "feralia_seen_letters";
const COLS = 3;
const holeX = (i: number) => 581 + (i % COLS) * 58;
const holeY = (i: number) => 170 + Math.floor(i / COLS) * 62;
const ROOF: [number, number][] = [[150, 232], [200, 198], [290, 198], [340, 232], [245, 163], [120, 258], [370, 258], [175, 214], [315, 214], [220, 178], [270, 178], [245, 140]];
const STARS = Array.from({ length: 40 }, (_, i) => ({ x: (i * 197) % 790 + 5, y: (i * 61) % 200 + 8, r: 0.6 + ((i * 7) % 5) / 5, d: (i % 7) * 0.6 }));
const FIREFLIES = Array.from({ length: 9 }, (_, i) => ({ x: 430 + ((i * 53) % 130), y: 330 + ((i * 37) % 90), d: i * 0.7 }));

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function clock(ms: number) {
  if (ms <= 0) return "0 s";
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min ${s % 60} s`;
  return `${s} s`;
}

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

type Open = { kind: "pigeon"; id: string } | { kind: "mail" } | { kind: "sign" } | null;
type Mode = "friend" | "fog" | "gift" | "send" | null;

export function HouseScene(props: HouseSceneProps) {
  const { locale, growth, pigeons, flights, friends, letters } = props;
  const t = DICTS[locale];
  const h = t.house;
  const router = useRouter();
  const now = useNow();
  const [open, setOpen] = useState<Open>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [painting, setPainting] = useState<string | null>(null);
  const [arrivalId, setArrivalId] = useState<string | null>(null);
  const [pending, setPending] = useState<SceneLetter | null>(null);
  const [swoop, setSwoop] = useState<SceneLetter | null>(null);
  const [copied, setCopied] = useState(false);

  const unread = letters.filter((l) => l.unread).length;
  const nestMine = useMemo(() => pigeons.filter((p) => p.mine && p.state === "home"), [pigeons]);
  const roof = useMemo(() => pigeons.filter((p) => !p.mine && (p.state === "stray" || p.state === "away")).slice(0, ROOF.length), [pigeons]);
  const arrival = letters.find((l) => l.id === arrivalId) ?? null;
  const painted = pigeons.find((p) => p.id === painting) ?? null;

  const closeAll = useCallback(() => {
    setOpen(null);
    setMode(null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAll();
        setPainting(null);
        setArrivalId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeAll]);

  // Find the next unseen unread letter. Keyed by the joined ids so a router refresh does not restart it.
  const unreadKey = letters.filter((l) => l.unread).map((l) => l.id).join(",");
  useEffect(() => {
    const seen = readSeen();
    const next = letters.find((l) => l.unread && !seen.includes(l.id)) ?? null;
    setPending((cur) => (cur && cur.id === next?.id ? cur : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadKey]);

  // Play the swoop for the current arrival, then open it.
  const pendingId = pending?.id ?? null;
  useEffect(() => {
    if (!pending) return;
    const seen = readSeen();
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, pending.id].slice(-200)));
    } catch {}
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const p = pending;
    if (reduced) {
      setArrivalId(p.id);
      return;
    }
    setSwoop(p);
    const id = setTimeout(() => {
      setSwoop(null);
      setArrivalId(p.id);
    }, 2500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingId]);

  const openPigeon = (id: string) => {
    setMode(null);
    setOpen({ kind: "pigeon", id });
  };
  const activate = (fn: () => void) => ({
    role: "button" as const,
    tabIndex: 0,
    onClick: fn,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    },
  });

  const hatchMs = growth.nextHatchAt ? new Date(growth.nextHatchAt).getTime() - now : null;
  const eggIndex = growth.nextHatchAt && nestMine.length < growth.nests ? nestMine.length : -1;
  const full = growth.flock >= growth.nests;

  const selected = open?.kind === "pigeon" ? pigeons.find((p) => p.id === open.id) ?? null : null;
  // After an action (gift, fog, send) the pigeon leaves the loft; a server-action re-render keeps this
  // client state, so close the popover once the pigeon it pointed at is gone instead of showing it empty.
  useEffect(() => {
    if (open?.kind === "pigeon" && !selected) {
      setOpen(null);
      setMode(null);
    }
  }, [open, selected]);
  const pos = (x: number, y: number) => ({ left: `${Math.min(88, Math.max(12, (x / 800) * 100))}%`, top: `${(y / 500) * 100}%` });
  let popAt = { x: 400, y: 250 };
  if (selected) {
    const ni = nestMine.findIndex((p) => p.id === selected.id);
    if (ni >= 0) popAt = { x: holeX(ni) - 150, y: holeY(ni) + 20 };
    else {
      const ri = roof.findIndex((p) => p.id === selected.id);
      if (ri >= 0) popAt = { x: ROOF[ri][0] + 40, y: ROOF[ri][1] + 40 };
    }
  }

  const hint = <small className="fh-hint">{t.privacyHint}</small>;
  const msgField = (
    <textarea name="message" required maxLength={props.messageMax} rows={3} placeholder={t.fogPlaceholder} aria-label={h.message} />
  );

  return (
    <div className="fh-wrap">
      <svg className="fh-scene" viewBox="0 0 800 500" role="group" aria-label={`${props.loftName}, ${props.cityName}`} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="fh-sky" x1="0" y1="0" x2="0" y2="1">
            {["#140d1c", "#2e1d38", "#5e3247", "#9a4f4c", "#c7774f"].map((c, i) => <stop key={c} offset={i / 4} stopColor={c} />)}
          </linearGradient>
          <radialGradient id="fh-halo"><stop offset="0" stopColor="#ffe9c0" stopOpacity=".55" /><stop offset="1" stopColor="#ffe9c0" stopOpacity="0" /></radialGradient>
          <radialGradient id="fh-glow"><stop offset="0" stopColor="#ffd58a" stopOpacity=".75" /><stop offset="1" stopColor="#ffd58a" stopOpacity="0" /></radialGradient>
          <radialGradient id="fh-vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#0b0610" stopOpacity=".6" /></radialGradient>
          <linearGradient id="fh-hole" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#150c08" /><stop offset="1" stopColor="#3a2418" /></linearGradient>
          <linearGradient id="fh-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3a2c" /><stop offset="1" stopColor="#1a1a14" /></linearGradient>
          <pattern id="fh-stone" width="24" height="12" patternUnits="userSpaceOnUse">
            <rect width="24" height="12" fill="#6a6560" />
            <path d="M0 0H24M0 6H24M6 0V6M18 6V12" stroke="#47423e" strokeWidth="1" fill="none" />
          </pattern>
          <pattern id="fh-planks" width="22" height="10" patternUnits="userSpaceOnUse">
            <rect width="22" height="10" fill="#6b4630" />
            <path d="M0 .5H22" stroke="#3f2819" strokeWidth="1" />
          </pattern>
          <pattern id="fh-shingle" width="16" height="10" patternUnits="userSpaceOnUse">
            <rect width="16" height="10" fill="#4a2c3c" />
            <path d="M0 5a8 5 0 0 0 16 0" fill="#5a3548" stroke="#2e1a26" strokeWidth="1" />
          </pattern>
          <filter id="fh-grain-wood" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02 0.4" numOctaves="2" seed="3" />
            <feColorMatrix values="0 0 0 0 .1  0 0 0 0 .05  0 0 0 0 .02  0 0 0 .35 0" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
          <filter id="fh-blur4"><feGaussianBlur stdDeviation="4" /></filter>
          <filter id="fh-blur10" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
          <filter id="fh-fog" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="3" seed="8" />
            <feColorMatrix values="0 0 0 0 .8  0 0 0 0 .75  0 0 0 0 .85  0 0 0 1.2 -.35" />
          </filter>
          <filter id="fh-film" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="2" />
            <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 -.18" />
          </filter>
          <clipPath id="fh-tower-clip"><rect x="545" y="110" width="190" height="330" rx="8" /></clipPath>
          {Array.from({ length: 12 }, (_, i) => (
            <clipPath key={i} id={`fh-hc${i}`}><path d={`M${holeX(i) - 19} ${holeY(i) + 22} V${holeY(i) - 6} a19 19 0 0 1 38 0 V${holeY(i) + 22}Z`} /></clipPath>
          ))}
        </defs>

        <rect width="800" height="500" fill="url(#fh-sky)" />
        <g className="fh-stars">
          {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff4dc" style={{ animationDelay: `${s.d}s` }} />)}
        </g>
        <g>
          <circle cx="640" cy="80" r="90" fill="url(#fh-halo)" />
          <circle cx="640" cy="80" r="40" fill="#f6ead0" />
          <circle cx="627" cy="70" r="7" fill="#d9c9a8" opacity=".6" />
          <circle cx="652" cy="92" r="9" fill="#d9c9a8" opacity=".5" />
          <circle cx="648" cy="62" r="4" fill="#d9c9a8" opacity=".5" />
        </g>
        <path d="M0 330 Q120 270 260 320 T520 300 T800 320 V420 H0Z" fill="#3a2440" opacity=".7" filter="url(#fh-blur4)" />
        <path d="M0 360 L30 320 L50 350 L80 300 L110 350 L140 315 L170 355 L210 305 L250 355 L290 320 L330 360 L380 310 L430 360 L470 325 L520 365 L570 315 L620 360 L670 320 L720 360 L760 325 L800 355 V430 H0Z" fill="#1c1226" />
        <rect y="425" width="800" height="75" fill="url(#fh-ground)" />

        {/* tree */}
        <g>
          <path d="M455 440 C450 400 470 380 458 340 C452 322 468 310 480 300" stroke="#2a1a16" strokeWidth="12" fill="none" strokeLinecap="round" />
          <path d="M462 350 C490 340 505 330 520 335 M470 320 C455 305 440 305 428 308" stroke="#2a1a16" strokeWidth="6" fill="none" strokeLinecap="round" />
          <g fill="#2b2a1c"><circle cx="500" cy="318" r="22" /><circle cx="520" cy="335" r="15" /><circle cx="432" cy="304" r="16" /><circle cx="478" cy="292" r="20" /></g>
          <path d="M515 338 V356" stroke="#2a1a16" strokeWidth="1.5" />
          <g className="fh-lantern"><circle cx="515" cy="368" r="22" fill="url(#fh-glow)" /><rect x="510" y="356" width="10" height="14" rx="2" fill="#ffd58a" stroke="#2a1a16" strokeWidth="1.5" /></g>
        </g>

        {/* house */}
        <g>
          <ellipse cx="245" cy="446" rx="190" ry="16" fill="#000" opacity=".35" />
          <rect x="95" y="410" width="300" height="30" fill="url(#fh-stone)" />
          <rect x="100" y="270" width="290" height="142" fill="url(#fh-planks)" />
          <rect x="100" y="270" width="290" height="142" filter="url(#fh-grain-wood)" />
          <rect x="100" y="270" width="290" height="142" fill="none" stroke="#2f1d12" strokeWidth="3" />
          <rect x="320" y="140" width="28" height="70" fill="#4a4048" />
          <rect x="316" y="134" width="36" height="9" fill="#2e2630" />
          <g className="fh-smoke" fill="#cfc4d4">
            <circle cx="334" cy="124" r="6" /><circle cx="340" cy="106" r="8" /><circle cx="332" cy="86" r="10" />
          </g>
          <polygon points="70,282 245,150 420,282" fill="url(#fh-shingle)" stroke="#2a1722" strokeWidth="3" />
          <path d="M70 282 L245 150 L420 282" stroke="#7a4a58" strokeWidth="2" fill="none" opacity=".5" />
          {[155, 335].map((x, i) => (
            <g key={x}>
              <circle cx={x} cy="345" r="42" fill="url(#fh-glow)" className="fh-flicker" style={{ animationDelay: `${i * 0.9}s` }} />
              <rect x={x - 22} y="320" width="44" height="50" rx="3" fill="#ffd58a" className="fh-flicker" style={{ animationDelay: `${i * 0.9}s` }} />
              <path d={`M${x - 22} 320 q8 20 4 50 M${x + 22} 320 q-8 20 -4 50`} stroke="#b5546b" strokeWidth="7" fill="none" />
              <path d={`M${x} 320V370M${x - 22} 345H${x + 22}`} stroke="#3f2819" strokeWidth="3" />
              <rect x={x - 26} y="368" width="52" height="6" fill="#4a2f1f" />
              {i === 0 ? <path d={`M${x - 12} 370 q3 -14 8 -16 q6 2 7 16Z`} fill="#1b1018" /> : null}
            </g>
          ))}
          {/* door */}
          <rect x="226" y="350" width="40" height="62" rx="20" fill="#4a2f1f" stroke="#2a190e" strokeWidth="3" />
          <circle cx="258" cy="384" r="2.5" fill="#c9a24a" />
          <circle cx="246" cy="368" r="14" fill="none" stroke="#5f7d4e" strokeWidth="4" />
          <circle cx="246" cy="368" r="14" fill="none" stroke="#b5546b" strokeWidth="1.5" strokeDasharray="2 7" />
          {/* jack-o-lantern */}
          <g className="fh-flicker" transform="translate(292 410)">
            <ellipse cy="-8" rx="14" ry="11" fill="#d9692f" />
            <path d="M-6 -12 l3 4 h-6z M6 -12 l3 4 h-6z M-6 -4 q6 5 12 0" fill="#ffd58a" stroke="#ffd58a" strokeWidth="1.5" />
            <path d="M0 -19 v-4" stroke="#5f7d4e" strokeWidth="3" />
          </g>
        </g>

        {/* roof pigeons */}
        {roof.map((p, i) => {
          const [x, y] = ROOF[i];
          return (
            <g key={p.id} className="fh-perch" {...activate(() => openPigeon(p.id))} aria-label={`${p.name}: ${h.pigeonMenu(p.name)}`}>
              <circle cx={x + 20} cy={y + 12} r="22" fill="transparent" />
              <svg x={x} y={y} width="40" height="26" overflow="visible"><Dove appearance={p.appearance} flip={i % 2 === 1} title={p.name} /></svg>
            </g>
          );
        })}

        {/* tower */}
        <g>
          <ellipse cx="640" cy="446" rx="110" ry="12" fill="#000" opacity=".35" />
          <polygon points="535,114 640,48 745,114" fill="url(#fh-shingle)" stroke="#2a1722" strokeWidth="3" />
          <rect x="545" y="110" width="190" height="330" rx="8" fill="url(#fh-planks)" />
          <rect x="545" y="110" width="190" height="330" rx="8" filter="url(#fh-grain-wood)" />
          <rect x="545" y="110" width="190" height="330" rx="8" fill="none" stroke="#2f1d12" strokeWidth="4" />
          {Array.from({ length: 12 }, (_, i) => {
            const x = holeX(i), y = holeY(i);
            const boarded = i >= growth.nests;
            const pg = !boarded ? nestMine[i] : undefined;
            return (
              <g key={i}>
                <path d={`M${x - 19} ${y + 22} V${y - 6} a19 19 0 0 1 38 0 V${y + 22}Z`} fill="url(#fh-hole)" stroke="#2a190e" strokeWidth="3" />
                {pg ? (
                  <g clipPath={`url(#fh-hc${i})`}>
                    <g className="fh-peek" {...activate(() => openPigeon(pg.id))} aria-label={h.pigeonMenu(pg.name)}>
                      <rect x={x - 19} y={y - 24} width="38" height="46" fill="transparent" />
                      <svg x={x - 20} y={y - 14} width="42" height="28" overflow="visible"><Dove appearance={pg.appearance} flip={i % 2 === 1} title={pg.name} /></svg>
                    </g>
                  </g>
                ) : null}
                {i === eggIndex ? (
                  <g className="fh-egg" style={{ transformOrigin: `${x}px ${y + 20}px` }}>
                    <ellipse cx={x} cy={y + 12} rx="7" ry="9" fill="#f3e6d0" stroke="#bfae92" />
                    <title>{h.egg}</title>
                  </g>
                ) : null}
                {!boarded && !pg && i !== eggIndex ? null : null}
                {!boarded ? <rect x={x - 12} y={y + 20} width="24" height="3" rx="1.5" fill="#8a5a3a" /> : null}
                {boarded ? (
                  <g>
                    <rect x={x - 24} y={y + 2} width="48" height="9" fill="#7a5238" stroke="#3f2819" transform={`rotate(-8 ${x} ${y})`} />
                    <rect x={x - 24} y={y + 14} width="48" height="9" fill="#6b4630" stroke="#3f2819" transform={`rotate(6 ${x} ${y})`} />
                    <title>{h.boarded}</title>
                  </g>
                ) : null}
              </g>
            );
          })}
          {/* plaque */}
          <g>
            <rect x="565" y="449" width="150" height="40" rx="5" fill="#f3e6d0" stroke="#8a6a4a" strokeWidth="2" />
            <text x="640" y="465" textAnchor="middle" className="fh-svgtext">{h.level(growth.level)} · {h.flock(growth.flock, growth.nests)}</text>
            <text x="640" y="481" textAnchor="middle" className="fh-svgtext fh-svgsmall">
              {hatchMs !== null && !full ? h.nextHatch(clock(hatchMs)) : h.full}
            </text>
          </g>
        </g>

        {/* mailbox */}
        <g {...activate(() => { setMode(null); setOpen({ kind: "mail" }); })} className="fh-hot" aria-label={h.unreadMail(unread)}>
          <rect x="30" y="400" width="7" height="42" fill="#4a2f1f" />
          <rect x="16" y="380" width="44" height="26" rx="12" fill="#5d6270" stroke="#2b2f3a" strokeWidth="2.5" />
          <rect x="52" y="388" width="3" height="12" fill="#2b2f3a" />
          <rect x="56" y={unread ? 372 : 384} width="4" height={unread ? 20 : 10} fill="#b8312f" className="fh-flag" />
          <rect x="56" y={unread ? 372 : 384} width="12" height="7" fill="#b8312f" />
          {unread ? (
            <g>
              <circle cx="16" cy="378" r="9" fill="#b5546b" stroke="#f3e6d0" strokeWidth="1.5" />
              <text x="16" y="382" textAnchor="middle" className="fh-badge">{unread}</text>
            </g>
          ) : null}
          <rect x="6" y="370" width="70" height="75" fill="transparent" />
        </g>

        {/* signpost */}
        <g {...activate(() => { setMode(null); setOpen({ kind: "sign" }); })} className="fh-hot" aria-label={h.signpost}>
          <rect x="415" y="360" width="7" height="82" fill="#4a2f1f" />
          <path d="M392 366 H452 L462 376 L452 386 H392Z" fill="#8a5a3a" stroke="#3f2819" strokeWidth="2" />
          <text x="424" y="380" textAnchor="middle" className="fh-signtext">{h.signpost.length > 16 ? h.signpost.slice(0, 14) + "…" : h.signpost}</text>
          <rect x="385" y="355" width="80" height="45" fill="transparent" />
        </g>

        {/* flights */}
        {flights.map((f, i) => {
          const a = new Date(f.departed).getTime();
          const b = new Date(f.arrives).getTime();
          const p = Math.min(1, Math.max(0, (now - a) / Math.max(1, b - a)));
          const x = 40 + p * 720;
          const y = 120 + i * 18 - Math.sin(p * Math.PI) * 50;
          return (
            <g key={f.id} transform={`translate(${x} ${y})`} className="fh-flight">
              <svg x="-22" y="-14" width="44" height="28" overflow="visible"><Dove appearance={f.appearance} title={h.inFlight(f.label)} /></svg>
              <rect x="-4" y="12" width="9" height="6" fill="#f3e6d0" stroke="#8a6a4a" strokeWidth=".6" />
              <path d="M-4 12 l4.5 3.5 l4.5 -3.5" stroke="#8a6a4a" strokeWidth=".6" fill="none" />
              <text y="30" textAnchor="middle" className="fh-flightlabel">{f.label}</text>
            </g>
          );
        })}
        {props.incoming > 0 ? (
          <g className="fh-omen"><title>{h.omen}</title><path d="M120 60 q10 -10 20 0 q10 -10 20 0" stroke="#e6d9ff" strokeWidth="2" fill="none" /><circle cx="140" cy="62" r="26" fill="#cdb8ff" opacity=".12" filter="url(#fh-blur4)" /></g>
        ) : null}

        {/* swoop */}
        {swoop ? (
          <g className="fh-swoop">
            <svg x="-30" y="-20" width="60" height="40" overflow="visible">
              <Dove appearance={swoop.pigeon?.appearance ?? { plumage: "ghost", pattern: "none", neck: "none", scarf: "none", ring: "brass" }} glow={!swoop.pigeon} />
            </svg>
          </g>
        ) : null}

        <rect y="380" width="800" height="120" filter="url(#fh-fog)" className="fh-fogband" opacity=".5" />
        {FIREFLIES.map((f, i) => <circle key={i} cx={f.x} cy={f.y} r="2" fill="#ffe9a0" className="fh-firefly" style={{ animationDelay: `${f.d}s` }} />)}
        <rect width="800" height="500" fill="url(#fh-vig)" pointerEvents="none" />
        <rect width="800" height="500" filter="url(#fh-film)" opacity=".5" pointerEvents="none" />
      </svg>

      <div className="fh-tag fh-serif">
        <b>{props.loftName}</b>
        <span>{props.cityName}</span>
        <span>{props.moon} · {props.night ? t.night : t.day}</span>
      </div>

      {open ? (
        <div className="fh-pop-layer">
          <div className="fh-paper fh-pop" style={open.kind === "pigeon" ? pos(popAt.x, popAt.y) : open.kind === "mail" ? { left: "22%", top: "50%" } : { left: "30%", top: "58%" }} role="dialog" aria-label={selected?.name ?? (open.kind === "mail" ? h.mailbox : h.signpost)}>
            <button type="button" className="fh-x" aria-label={h.closeBtn} onClick={closeAll}>×</button>
            {selected ? (
              <>
                <h3 className="fh-serif">{selected.name}</h3>
                <p className="fh-meta">{h.ring} {selected.ring}{!selected.mine ? ` · ${selected.state === "stray" ? t.strayHome(selected.homeName) : selected.homeName}` : ""}</p>
                {selected.mine && selected.state === "home" ? (
                  <>
                    <div className="fh-row fh-wrapx">
                      <button type="button" className="fh-btn" onClick={() => setMode("friend")}>{h.sendFriend}</button>
                      <button type="button" className="fh-btn" onClick={() => setMode("fog")}>{t.fog}</button>
                      <button type="button" className="fh-btn" onClick={() => { setPainting(selected.id); closeAll(); }}>{h.paint}</button>
                      <button type="button" className="fh-btn" onClick={() => setMode("gift")}>{t.gift}</button>
                    </div>
                    {mode === "friend" ? (
                      friends.length ? (
                        <form action={sendToFriendAction} className="fh-form">
                          <input type="hidden" name="pigeon" value={selected.id} />
                          <label>{h.friendLabel}
                            <select name="friend" required>{friends.map((f) => <option key={f.id} value={f.id}>{f.name} · {f.city}</option>)}</select>
                          </label>
                          {msgField}{hint}
                          <button type="submit" className="fh-btn fh-btn-primary">{t.send}</button>
                        </form>
                      ) : <p className="fh-hint">{h.noFriends}</p>
                    ) : null}
                    {mode === "fog" ? (
                      <form action={fogAction} className="fh-form">
                        <input type="hidden" name="pigeon" value={selected.id} />
                        <p className="fh-hint">{t.fogHint}</p>
                        {msgField}{hint}
                        <button type="submit" className="fh-btn fh-btn-primary">{t.fog}</button>
                      </form>
                    ) : null}
                    {mode === "gift" ? (
                      <form action={giftAction} className="fh-form">
                        <input type="hidden" name="pigeon" value={selected.id} />
                        <p className="fh-hint">{h.signText}</p>
                        <button type="submit" className="fh-btn fh-btn-primary">{t.gift}</button>
                      </form>
                    ) : null}
                  </>
                ) : null}
                {!selected.mine && selected.state === "stray" ? (
                  <>
                    <form action={sendAction} className="fh-form">
                      <input type="hidden" name="pigeon" value={selected.id} />
                      <textarea name="message" required maxLength={props.messageMax} rows={3} placeholder={t.writeTo(selected.homeName)} aria-label={h.message} />
                      {hint}
                      <button type="submit" className="fh-btn fh-btn-primary">{h.releaseHome}</button>
                    </form>
                    <form action={careAction} className="fh-form">
                      <input type="hidden" name="pigeon" value={selected.id} />
                      <button type="submit" className="fh-btn">{t.care(selected.care, props.adoptCare)}</button>
                    </form>
                  </>
                ) : null}
                {!selected.mine && selected.state === "away" ? (
                  <form action={sendAction} className="fh-form">
                    <input type="hidden" name="pigeon" value={selected.id} />
                    <textarea name="message" required maxLength={props.messageMax} rows={3} placeholder={t.writeTo(selected.homeName)} aria-label={h.message} />
                    {hint}
                    <button type="submit" className="fh-btn fh-btn-primary">{h.writeBack}</button>
                  </form>
                ) : null}
              </>
            ) : null}
            {open.kind === "mail" ? (
              <>
                <h3 className="fh-serif">{h.mailbox}</h3>
                {letters.length === 0 ? <p className="fh-hint">{h.emptyMailbox}</p> : (
                  <ul className="fh-letters">
                    {letters.map((l) => (
                      <li key={l.id}>
                        <button type="button" className="fh-letter-row" data-unread={l.unread ? "1" : undefined} onClick={() => { closeAll(); setArrivalId(l.id); }}>
                          <span className="fh-stamp-sm">{t.stamp[l.kind]}</span>
                          <span className="fh-serif fh-clip">{l.body}</span>
                          <small>{l.from} · {l.when}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : null}
            {open.kind === "sign" ? (
              <>
                <h3 className="fh-serif">{h.signpost}</h3>
                <p>{h.signText}</p>
                {props.giftLink ? (
                  <div className="fh-row">
                    <input className="fh-link" readOnly value={props.giftLink} aria-label={t.giftShare} onFocus={(e) => e.currentTarget.select()} />
                    <button type="button" className="fh-btn" onClick={async () => { try { await navigator.clipboard.writeText(props.giftLink ?? ""); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {} }}>{copied ? h.copied : h.copy}</button>
                  </div>
                ) : <p className="fh-hint">{h.signNoLink}</p>}
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {painted && painted.mine ? <Painter pigeon={painted} ghostUnlocked={props.ghostUnlocked} locale={locale} onClose={() => setPainting(null)} /> : null}
      {arrival ? <Arrival letter={arrival} locale={locale} messageMax={props.messageMax} onClose={() => { setArrivalId(null); router.refresh(); }} /> : null}
    </div>
  );
}
