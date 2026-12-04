import type { CSSProperties } from "react";

export function Pigeon({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 60 40" className={className} style={style} aria-hidden>
      <path d="M6 27 Q18 11 37 16 L47 11 Q54 10 55 16 L51 19 Q46 31 29 32 L12 32 Z" fill="currentColor" />
      <path d="M19 23 Q30 13 41 22 Q30 27 19 23Z" fill="#1a1029" />
      <circle cx="49" cy="14.5" r="2" fill="#39ff14" />
      <path d="M55 15 L59 16.5 L55 18Z" fill="#ff6a00" />
    </svg>
  );
}
