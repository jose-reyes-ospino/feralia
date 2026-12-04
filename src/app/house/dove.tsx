"use client";

import { useId } from "react";
import { COLORS, type Appearance } from "@/lib/appearance";

const BODY = "M-26 4 C-24 -6 -12 -12 2 -12 C10 -13 14 -18 16 -22 C18 -29 27 -29 29 -23 C31 -19 29 -15 27 -12 C25 -7 24 -2 20 4 C14 12 2 15 -8 13 L-30 9Z";
const WING = "M-21 2 C-13 -9 4 -10 14 -3 C6 4 -8 8 -21 6Z";

export function Dove({ appearance, className, flip, glow, title }: { appearance: Appearance; className?: string; flip?: boolean; glow?: boolean; title?: string }) {
  const uid = useId().replace(/:/g, "");
  const { plumage, pattern, neck, scarf, ring } = appearance;
  const ghost = plumage === "ghost";
  const fill = COLORS.plumage[plumage];
  const neckC = COLORS.neck[neck];
  const scarfC = COLORS.scarf[scarf];
  const ringC = COLORS.ring[ring];
  const dark = plumage === "black" ? "#1f1f24" : "#2c2d33";
  const patC = plumage === "white" || plumage === "ghost" ? "#9aa2ad" : "#2c2d33";
  return (
    <svg className={className} viewBox="-44 -32 84 54" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title} style={flip ? { transform: "scaleX(-1)" } : undefined}>
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".3" />
          <stop offset=".5" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </linearGradient>
        {neckC ? (
          <linearGradient id={`${uid}n`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={neckC[0]} />
            <stop offset=".5" stopColor={neckC[1]} />
            <stop offset="1" stopColor={neckC[0]} />
          </linearGradient>
        ) : null}
        <clipPath id={`${uid}w`}>
          <path d={WING} />
        </clipPath>
        <filter id={`${uid}b`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <g opacity={ghost ? 0.82 : 1}>
        {ghost || glow ? <path d={BODY} fill="#cfe0ff" opacity=".6" filter={`url(#${uid}b)`} /> : null}
        <path d="M-26 4 L-40 1 L-41 9 L-26 10Z" fill={dark} />
        <path d="M1 13 v6 M6 13 v6" stroke="#c75a5a" strokeWidth="1.4" strokeLinecap="round" />
        <rect x="4.6" y="15" width="3" height="2.4" fill={ringC} />
        <path d={BODY} fill={fill} />
        {plumage === "pied" ? (
          <g fill="#efe3cc">
            <ellipse cx="-4" cy="6" rx="8" ry="4.5" />
            <ellipse cx="18" cy="-2" rx="4" ry="3.5" />
            <ellipse cx="-18" cy="3" rx="4" ry="2.5" />
          </g>
        ) : null}
        <path d={BODY} fill={`url(#${uid}s)`} />
        <path d={WING} fill="#fff" opacity=".14" />
        {pattern === "bar" ? <path d="M-9 -3 C-5 1 1 2 6 1 M-13 0 C-9 4 -3 5 2 4" stroke={patC} strokeWidth="2" strokeLinecap="round" fill="none" /> : null}
        {pattern === "check" ? (
          <g clipPath={`url(#${uid}w)`} fill={patC} opacity=".75">
            {[-16, -9, -2, 5, 12].flatMap((x) => [-6, -1, 4].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="3" height="3" transform={`rotate(45 ${x + 1.5} ${y + 1.5})`} />))}
          </g>
        ) : null}
        {neckC ? <path d="M13 -17 C17 -11 21 -7 24 -3 C19 -1 13 -4 9 -9Z" fill={`url(#${uid}n)`} opacity=".9" /> : null}
        {scarfC ? (
          <g>
            <path d="M11 -13 C15 -9 21 -8 25 -11" stroke={scarfC} strokeWidth="3.4" strokeLinecap="round" fill="none" />
            <path d="M14 -10 l-3 9 l4 -1 z" fill={scarfC} />
          </g>
        ) : null}
        <ellipse cx="29.3" cy="-22.4" rx="1.7" ry="1.1" fill="#ece6e0" />
        <path d="M29 -22 L35 -20.4 L29 -19.4Z" fill="#3a3436" />
        <circle cx="24.6" cy="-23" r="2" fill={ghost ? "#bcd8ff" : "#e8863a"} />
        <circle cx="24.6" cy="-23" r=".9" fill="#111" />
      </g>
    </svg>
  );
}
