"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Pigeon } from "./pigeon";

function fmt(ms: number, arriving: string) {
  if (ms <= 0) return arriving;
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min ${r} s`;
  return `${r} s`;
}

/** A live clock. When it hits zero the server lands the flight on the next render. */
export function Countdown({ to, arriving }: { to: string; arriving: string }) {
  const router = useRouter();
  const target = new Date(to).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (now >= target + 1000) router.refresh();
  }, [now, target, router]);
  return <>{fmt(target - now, arriving)}</>;
}

export function FlightTrack({ from, to, departed, arrives, label, arriving }: { from: string; to: string; departed: string; arrives: string; label: string; arriving: string }) {
  const start = new Date(departed).getTime();
  const end = new Date(arrives).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const pct = Math.min(100, Math.max(0, ((now - start) / Math.max(1, end - start)) * 100));
  return (
    <div className="flight">
      <div className="track">
        <Pigeon style={{ left: `${pct}%` }} />
      </div>
      <div className="ends">
        <span>{from}</span>
        <b>
          {label} · <Countdown to={arrives} arriving={arriving} />
        </b>
        <span>{to}</span>
      </div>
    </div>
  );
}

/** Polls gently while something is on its way, so arrivals show up without a reload. */
export function AutoRefresh({ at }: { at?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!at) return;
    const wait = Math.max(1500, new Date(at).getTime() - Date.now() + 1500);
    const id = setTimeout(() => router.refresh(), Math.min(wait, 2_147_000_000));
    return () => clearTimeout(id);
  }, [at, router]);
  return null;
}
