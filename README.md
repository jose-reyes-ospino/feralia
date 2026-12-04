<p align="center">
  <img src="public/brand/feralia-horizontal-oscuro.png" alt="Feralia" width="420">
</p>

# Feralia 🕯️🐦

A spooky, multiplayer carrier-pigeon post in English, Spanish and Portuguese. Built for **Kiroween 2026** (category: Resurrection). A pigeon only flies home.

**The one rule: a pigeon only flies home.** To write to someone you need a pigeon born in their loft. Giving away a pigeon born in yours is giving someone your address. Lost pigeons land in strangers' lofts; some come back as ghosts; ravens steal letters.

## Play
1. Open a loft: give it a name and pick a city. No email, no password.
2. Save your **seal** (six words). It is the only way back if you lose the browser.
3. **Regalar** a pigeon and share the link. Whoever claims it can write to you.
4. Release a pigeon from someone else with a message. It flies home at 70 km/h.
5. Care for strays three times and they become yours, or release them home with a note.

## For judges
- **Live app:** _URL added after deploy_. No login: the app creates an anonymous loft for you.
- **Video (< 3 min):** _YouTube link added before submission_.
- The live app runs with `TIME_SCALE=60`, so a 4-hour real flight takes 4 minutes.
- **Try it with two players:** open the app in a normal window and in a private window.
  1. In each window, open a loft in a different city (type the city and pick it from the list).
  2. In window A press **Give away** on a pigeon and copy the link. Open it in window B and take the pigeon.
  3. In window B, write a note on that pigeon and press **Send**. Watch it fly; the letter lands in window A.
  4. About 45 seconds after opening a loft, a stray from *The Loft on the Hill* arrives: care for it 3 times to adopt it, or release it with a note.
- Language switch (EN / ES / PT) is at the top right.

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
Specs and steering live in [`.kiro/`](.kiro): requirements, design and tasks for the pigeon post, plus product, tech and structure steering. The full write-up is in [`docs/KIRO_USAGE.md`](docs/KIRO_USAGE.md).

## Safety and security
- **Block** a sender from any letter: you never receive their letters again. **Report** also blocks, and keeps a copy for review.
- A loft reported by 3 different lofts is silenced: its letters reach nobody. Reports are in the `reports` table.
- Anonymous key in an `HttpOnly`, `SameSite=Lax`, `Secure` cookie; only its SHA-256 is stored. Seal: 8 words (~60 bits), stored as HMAC with `SECRET`.
- Rate limits per IP: 5 restores/hour, 5 new lofts/hour, 120 city searches/minute.
- Every id from a form is checked as a UUID; every move of a pigeon is a guarded update, so double clicks cannot duplicate it.
- On-screen notes come from fixed keys (`?n=released`), never from free text in the URL.
- Production headers: CSP, `X-Frame-Options: DENY`, HSTS, `nosniff`, strict referrer, no `X-Powered-By`.
- City data and letters are rendered as text by React; nothing is injected as HTML.

## Third-party code and data
No pre-existing code of ours was reused; everything was written during the Submission Period.
Libraries: Next.js, React (MIT), Drizzle ORM, PGlite (Apache-2.0), postgres.js (Unlicense), SunCalc (BSD-2-Clause); dev: TypeScript, Vitest, fast-check (MIT/Apache-2.0).
Data: GeoNames city list (CC BY 4.0). No third-party images, audio or fonts.

## City data
World cities (population ≥ 15,000) come from [GeoNames](https://www.geonames.org), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
`data/cities.tsv.gz` is built with `node scripts/build-cities.mjs <dir>` from `cities15000.zip`, `alternateNamesV2.zip` and `admin1CodesASCII.txt`, and loaded into the database on first start.

## License
Code: [MIT](LICENSE). City data: GeoNames, CC BY 4.0.
