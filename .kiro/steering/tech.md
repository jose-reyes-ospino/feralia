---
inclusion: always
---

# Tech

- Next.js 16 App Router, React 19, TypeScript strict. Server components + server actions; no client state library.
- Postgres via Drizzle ORM. `DATABASE_URL` set: postgres-js (e.g. Neon). Unset: embedded PGlite in `.data/pglite`.
- Schema is created at startup from `BOOTSTRAP_SQL` in `src/lib/schema.ts` (`CREATE ... IF NOT EXISTS`). Keep it in sync with the Drizzle tables.
- Pure rules live in `src/lib/game.ts` and must stay free of I/O so they are unit-testable.
- Flights are resolved lazily: the outcome is decided at departure; `resolveDueFlights` lands anything whose `arrives_at` passed. No worker process.
- Landing is idempotent: claim the flight with `UPDATE ... WHERE resolved = false RETURNING` inside the transaction.
- Auth: random 32-byte key in an `HttpOnly` cookie; only its SHA-256 is stored. Recovery phrase stored as HMAC with `SECRET`. Restores are rate-limited per IP.
- Never commit secrets. Everything configurable goes in `.env` with a blank entry in `.env.example`.
- Tests: Vitest (`npm test`). Integration tests run on a temporary PGlite database.
- License: MIT. Dependencies must be OSI-licensed.
