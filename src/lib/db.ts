import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/** Both drivers expose the same query API; we type against the postgres-js one. */
export type DB = ReturnType<typeof drizzlePostgres<typeof schema>>;

const globalForDb = globalThis as unknown as { __palomarDb?: Promise<DB> };

async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  let db: DB;
  if (url) {
    db = drizzlePostgres(postgres(url, { prepare: false, max: 5 }), { schema });
  } else {
    const dir = path.resolve(process.env.PGLITE_DIR ?? ".data/pglite");
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    db = drizzlePglite(new PGlite(dir), { schema }) as unknown as DB;
  }

  for (const statement of schema.BOOTSTRAP_SQL.split(";")) {
    if (statement.trim()) await db.execute(sql.raw(statement));
  }
  await loadCities(db);
  return db;
}

/** Fills the cities table from data/cities.tsv.gz, again whenever the file changes. Takes a few seconds. */
async function loadCities(db: DB) {
  const file = path.join(process.cwd(), "data", "cities.tsv.gz");
  if (!fs.existsSync(file)) return;
  const version = String(fs.statSync(file).size);
  const loaded = await db.execute(sql`select value from app_meta where key = 'cities_version'`);
  const current = (Array.isArray(loaded) ? loaded : (loaded as { rows: { value: string }[] }).rows)[0] as { value?: string } | undefined;
  if (current?.value === version) return;
  const rows = zlib
    .gunzipSync(fs.readFileSync(file))
    .toString("utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [id, name, en, es, pt, country, admin1, lat, lon, pop, search] = line.split("\t");
      return {
        id: Number(id),
        name,
        nameEn: en || null,
        nameEs: es || null,
        namePt: pt || null,
        country,
        admin1: admin1 || null,
        lat: Number(lat),
        lon: Number(lon),
        population: Math.min(Number(pop) || 0, 2_147_483_647),
        search,
      };
    });
  await db.transaction(async (tx) => {
    await tx.delete(schema.cities);
    for (let i = 0; i < rows.length; i += 1000) {
      await tx.insert(schema.cities).values(rows.slice(i, i + 1000));
    }
    await tx.execute(
      sql`insert into app_meta (key, value) values ('cities_version', ${version}) on conflict (key) do update set value = excluded.value`,
    );
  });
}

/** One connection per server process, reused across hot reloads in dev. */
export function getDb(): Promise<DB> {
  globalForDb.__palomarDb ??= connect().catch((err) => {
    globalForDb.__palomarDb = undefined;
    throw err;
  });
  return globalForDb.__palomarDb;
}
