import { boolean, doublePrecision, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

/** An anonymous account. No email, no name: only a recovery phrase hash. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  recoveryHash: text("recovery_hash").notNull().unique(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** One row per browser that holds a key. Only the hash is stored. */
export const authTokens = pgTable("auth_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** A loft. user_id is null for non-player lofts (the haunted one). */
export const lofts = pgTable("lofts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").unique(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  lat: doublePrecision("lat").notNull(),
  lon: doublePrecision("lon").notNull(),
  /** When the last egg hatched; eggs hatch lazily from here (see hatchesDue). */
  lastHatchAt: ts("last_hatch_at").notNull().defaultNow(),
  /** Earned by adopting a stray under a full moon. */
  ghostUnlocked: boolean("ghost_unlocked").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/**
 * state:
 *  home    at its home loft
 *  away    at another loft, ready to fly home with a message
 *  stray   lost, landed at a stranger's loft
 *  gifted  in a cage, waiting for someone to claim the gift
 *  flying  in the air (current_loft_id is null)
 */
export const pigeons = pgTable("pigeons", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  homeLoftId: uuid("home_loft_id").notNull(),
  currentLoftId: uuid("current_loft_id"),
  state: text("state").notNull(),
  care: integer("care").notNull().default(0),
  lastCareAt: ts("last_care_at"),
  ghost: boolean("ghost").notNull().default(false),
  /** An Appearance (src/lib/appearance.ts). Always validated before it is written. */
  appearance: jsonb("appearance"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** The outcome is decided at departure; arrival is resolved lazily when arrives_at has passed. */
export const flights = pgTable("flights", {
  id: uuid("id").primaryKey().defaultRandom(),
  pigeonId: uuid("pigeon_id").notNull(),
  fromLoftId: uuid("from_loft_id").notNull(),
  toLoftId: uuid("to_loft_id").notNull(),
  message: text("message"),
  departedAt: ts("departed_at").notNull().defaultNow(),
  arrivesAt: ts("arrives_at").notNull(),
  outcome: text("outcome").notNull(),
  landedLoftId: uuid("landed_loft_id"),
  resolved: boolean("resolved").notNull().default(false),
});

/** kind: letter | stray | ghost | raven */
export const letters = pgTable("letters", {
  id: uuid("id").primaryKey().defaultRandom(),
  loftId: uuid("loft_id").notNull(),
  fromLoftId: uuid("from_loft_id"),
  pigeonId: uuid("pigeon_id"),
  body: text("body").notNull(),
  kind: text("kind").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  readAt: ts("read_at"),
});

export const gifts = pgTable("gifts", {
  code: text("code").primaryKey(),
  pigeonId: uuid("pigeon_id").notNull(),
  fromLoftId: uuid("from_loft_id").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  claimedBy: uuid("claimed_by"),
});

/** World cities from GeoNames (CC BY 4.0). `search` holds every name, unaccented, as "|name|name|". */
export const cities = pgTable("cities", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  nameEn: text("name_en"),
  nameEs: text("name_es"),
  namePt: text("name_pt"),
  country: text("country").notNull(),
  admin1: text("admin1"),
  lat: doublePrecision("lat").notNull(),
  lon: doublePrecision("lon").notNull(),
  population: integer("population").notNull().default(0),
  search: text("search").notNull(),
});

export const restoreAttempts = pgTable("restore_attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  ip: text("ip").notNull(),
  at: ts("at").notNull().defaultNow(),
});

/** One row per rate-limited action (restore, create, ...). Old rows are pruned. */
export const rateEvents = pgTable("rate_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(),
  ip: text("ip").notNull(),
  at: ts("at").notNull().defaultNow(),
});

/** The blocker loft never receives letters from the blocked loft again. */
export const blocks = pgTable("blocks", {
  blockerLoftId: uuid("blocker_loft_id").notNull(),
  blockedLoftId: uuid("blocked_loft_id").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

/** A report also blocks. Lofts reported by several different lofts are silenced for everyone. */
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  letterId: uuid("letter_id"),
  reporterLoftId: uuid("reporter_loft_id").notNull(),
  reportedLoftId: uuid("reported_loft_id").notNull(),
  body: text("body").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recovery_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lofts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  city text NOT NULL,
  lat double precision NOT NULL,
  lon double precision NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS pigeons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  home_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  current_loft_id uuid REFERENCES lofts(id) ON DELETE SET NULL,
  state text NOT NULL,
  care integer NOT NULL DEFAULT 0,
  last_care_at timestamptz,
  ghost boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pigeons_current_idx ON pigeons(current_loft_id);
CREATE INDEX IF NOT EXISTS pigeons_home_idx ON pigeons(home_loft_id);
CREATE TABLE IF NOT EXISTS flights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pigeon_id uuid NOT NULL REFERENCES pigeons(id) ON DELETE CASCADE,
  from_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  to_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  message text,
  departed_at timestamptz NOT NULL DEFAULT now(),
  arrives_at timestamptz NOT NULL,
  outcome text NOT NULL,
  landed_loft_id uuid REFERENCES lofts(id) ON DELETE SET NULL,
  resolved boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS flights_due_idx ON flights(resolved, arrives_at);
CREATE TABLE IF NOT EXISTS letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  from_loft_id uuid REFERENCES lofts(id) ON DELETE SET NULL,
  pigeon_id uuid REFERENCES pigeons(id) ON DELETE SET NULL,
  body text NOT NULL,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS letters_loft_idx ON letters(loft_id, created_at);
CREATE TABLE IF NOT EXISTS gifts (
  code text PRIMARY KEY,
  pigeon_id uuid NOT NULL REFERENCES pigeons(id) ON DELETE CASCADE,
  from_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_by uuid REFERENCES lofts(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS restore_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS restore_attempts_idx ON restore_attempts(ip, at);
CREATE TABLE IF NOT EXISTS cities (
  id integer PRIMARY KEY,
  name text NOT NULL,
  name_en text,
  name_es text,
  name_pt text,
  country text NOT NULL,
  admin1 text,
  lat double precision NOT NULL,
  lon double precision NOT NULL,
  population integer NOT NULL DEFAULT 0,
  search text NOT NULL
);
CREATE INDEX IF NOT EXISTS cities_pop_idx ON cities(population DESC);
CREATE TABLE IF NOT EXISTS rate_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  ip text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_events_idx ON rate_events(kind, ip, at);
CREATE TABLE IF NOT EXISTS blocks (
  blocker_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  blocked_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_loft_id, blocked_loft_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id uuid REFERENCES letters(id) ON DELETE SET NULL,
  reporter_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  reported_loft_id uuid NOT NULL REFERENCES lofts(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reporter_loft_id, reported_loft_id)
);
CREATE INDEX IF NOT EXISTS reports_reported_idx ON reports(reported_loft_id);
ALTER TABLE pigeons ADD COLUMN IF NOT EXISTS appearance jsonb;
ALTER TABLE lofts ADD COLUMN IF NOT EXISTS last_hatch_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE lofts ADD COLUMN IF NOT EXISTS ghost_unlocked boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS app_meta (
  key text PRIMARY KEY,
  value text NOT NULL
)
`;
