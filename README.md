# El Palomar Maldito 🕯️🐦

A spooky, multiplayer carrier-pigeon post in English, Spanish and Portuguese. Built for **Kiroween 2026** (category: Resurrection).

**The one rule: a pigeon only flies home.** To write to someone you need a pigeon born in their loft. Giving away a pigeon born in yours is giving someone your address. Lost pigeons land in strangers' lofts; some come back as ghosts; ravens steal letters.

## Play
1. Open a loft: give it a name and pick a city. No email, no password.
2. Save your **seal** (six words). It is the only way back if you lose the browser.
3. **Regalar** a pigeon and share the link. Whoever claims it can write to you.
4. Release a pigeon from someone else with a message. It flies home at 70 km/h.
5. Care for strays three times and they become yours, or release them home with a note.

## Run locally
```bash
npm install
cp .env.example .env      # optional
TIME_SCALE=600 npm run dev # http://localhost:3210, flights 600x faster
npm test
```
Without `DATABASE_URL` it uses an embedded Postgres (PGlite) in `.data/`.

## Deploy
Any Node host. On Vercel: set `DATABASE_URL` (e.g. Neon), `SECRET` (long random string) and optionally `TIME_SCALE`.

## How it works
- Next.js 16 server components and server actions, Drizzle ORM, Postgres or PGlite.
- Flights are decided at departure and landed lazily when their time passes; landing is idempotent. No worker.
- Anonymous accounts: random key in an HttpOnly cookie (hash stored), seal phrase stored as HMAC, rate-limited restore.

## Built with Kiro
Specs and steering live in [`.kiro/`](.kiro): requirements, design and tasks for the pigeon post, plus product, tech and structure steering.

## City data
World cities (population ≥ 15,000) come from [GeoNames](https://www.geonames.org), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
`data/cities.tsv.gz` is built with `node scripts/build-cities.mjs <dir>` from `cities15000.zip`, `alternateNamesV2.zip` and `admin1CodesASCII.txt`, and loaded into the database on first start.

## License
Code: [MIT](LICENSE). City data: GeoNames, CC BY 4.0.
