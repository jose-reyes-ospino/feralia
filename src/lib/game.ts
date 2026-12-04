/** Pure game rules. No database, no clock: everything is passed in, so it is easy to test. */

export const SPEED_KMH = 70;
export const MIN_FLIGHT_MS = 30_000;
export const ADOPT_CARE = 3;
export const CARE_COOLDOWN_MS = 60 * 60 * 1000;
export const MESSAGE_MAX = 140;

export type Outcome = "arrive" | "lost" | "raven";

export interface Point {
  lat: number;
  lon: number;
}

export function timeScale(): number {
  const n = Number(process.env.TIME_SCALE ?? 1);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Great-circle distance (haversine). */
export function distanceKm(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** A pigeon flies about 70 km/h. Same-city flights still take a little while. */
export function flightMs(km: number, scale = 1): number {
  const ms = (Math.max(km, 5) / SPEED_KMH) * 3_600_000;
  return Math.max(MIN_FLIGHT_MS, Math.round(ms / scale));
}

/** Rough local hour from longitude: good enough to know if it is night. */
export function isNight(lon: number, now: Date): boolean {
  const hour = (now.getUTCHours() + now.getUTCMinutes() / 60 + lon / 15 + 48) % 24;
  return hour >= 20 || hour < 5;
}

/** Night flights get lost more often. Ravens steal a few letters. */
export function decideOutcome(roll: number, night: boolean): Outcome {
  const lost = night ? 0.15 : 0.08;
  if (roll < lost) return "lost";
  if (roll < lost + 0.04) return "raven";
  return "arrive";
}

/** A ghost letter: some letters have faded away. */
export function fade(text: string, rand: () => number = Math.random): string {
  return [...text].map((c) => (c.trim() && rand() < 0.35 ? "·" : c)).join("");
}

/** The leg ring: city code plus four characters of the pigeon id. */
export function ring(cityCode: string, pigeonId: string): string {
  return `${cityCode}-${pigeonId.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
}

export function canCare(lastCareAt: Date | null, now: Date, scale = 1): boolean {
  return !lastCareAt || now.getTime() - lastCareAt.getTime() >= CARE_COOLDOWN_MS / scale;
}

export function cleanMessage(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MESSAGE_MAX);
}

export function moonName(phase: number): string {
  if (phase < 0.03 || phase > 0.97) return "luna nueva";
  if (phase < 0.22) return "luna creciente";
  if (phase < 0.28) return "cuarto creciente";
  if (phase < 0.47) return "gibosa creciente";
  if (phase < 0.53) return "luna llena";
  if (phase < 0.72) return "gibosa menguante";
  if (phase < 0.78) return "cuarto menguante";
  return "luna menguante";
}

export const PIGEON_NAMES = [
  "Ceniza", "Pluma", "Hollín", "Eco", "Brisa", "Niebla", "Carbón", "Vela", "Susurro", "Cripta",
  "Lirio", "Sombra", "Bruma", "Ámbar", "Musgo", "Polilla", "Farol", "Grava", "Escarcha", "Tizón",
];
