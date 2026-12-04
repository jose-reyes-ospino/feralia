import fs from "node:fs";
import path from "node:path";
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
  return db;
}

/** One connection per server process, reused across hot reloads in dev. */
export function getDb(): Promise<DB> {
  globalForDb.__palomarDb ??= connect().catch((err) => {
    globalForDb.__palomarDb = undefined;
    throw err;
  });
  return globalForDb.__palomarDb;
}
