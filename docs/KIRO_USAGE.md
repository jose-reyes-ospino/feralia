# How Kiro was used

El Palomar Maldito was built in one day (4 December 2026) in conversation with the Kiro agent, running in the Kiro Crew dashboard. This page describes what actually happened; it does not claim features that were not used.

## 1. Vibe coding the idea and the look
- The idea started as a retro encyclopedia and turned into a pigeon-post game after talking through data sources, licences and costs with Kiro.
- Kiro drew interactive mockups inline in the chat (HTML widgets): three visual directions (Neon 95, Gothic 1870, Fog), then a "spooky neon" direction that became the final style.
- Kiro researched the facts behind the game: how homing pigeons really work (they only fly home, ~70 km/h), the Kiroween rules, Neon's free plan, GeoNames licensing.

## 2. Steering docs (`.kiro/steering/`)
Written early and updated as the project changed:
- `product.md`: the one rule (a pigeon only flies home), the spooky layer, privacy principles, the three languages.
- `tech.md`: stack, lazy flight resolution, idempotent landing, auth model, city data, licences.
- `structure.md`: where things live.

## 3. Spec (`.kiro/specs/pigeon-post/`)
- `requirements.md`: EARS-style requirements for accounts, gifts, sending, arrivals, strays and the loft screen.
- `design.md`: data model, lazy flights, auth, block/report, hardening.
- `tasks.md`: the checklist, ticked as features landed.

The first version of the spec was written right after the first working build, to capture the rules that the code had settled; every later feature (languages, world cities, security, block and report) was added to the spec and steering alongside the code.

## 4. Building and verifying
- Kiro wrote the Next.js app, the game rules and the database layer, and ran the checks itself: TypeScript, 19 Vitest tests (unit tests for the rules and integration tests on an embedded Postgres), `next build`, real HTTP walkthroughs of the forms, and a headless Chrome check of the city picker.
- Bugs found that way and fixed: dev scripts blocked when the preview opened `127.0.0.1`, headers not applied to `/`, a double-send race on pigeons.
- A security pass reviewed every input and action: UUID checks, guarded updates, rate limits, note keys instead of URL text, safe redirects, production security headers. Block and report were added with tests.

## Not used
Agent hooks, MCP servers and Kiro Powers were not used in this project.
