# How Kiro was used

El Palomar Maldito was built on 4 December 2026, inside the Kiroween 2026 Submission Period, in conversation with the Kiro agent running in **Kiro Crew** (the dashboard). This page answers the questions in the Official Rules and only describes what actually happened.

## Kiro IDE, CLI, Web, Crew
Everything was done in one Kiro Crew chat session. Crew mattered in three ways:
- **Inline widgets**: Kiro drew clickable HTML mockups in the chat, so we picked the look (three directions, then a "spooky neon" one) before writing code.
- **Preview tab**: the dev server was shown live next to the chat, and Kiro fixed what broke there (Next.js was blocking its dev scripts for `127.0.0.1`).
- **Research in the loop**: Kiro looked up the facts the game is built on (homing pigeons only fly home at ~70 km/h), these rules, Neon's free plan and GeoNames' licence, and changed the plan when a fact changed it (Spotify's API rules ruled out an earlier music idea).

We did not try the IDE, CLI or Web for this project, so we cannot compare them.

## Spec-driven development
`.kiro/specs/pigeon-post/` holds `requirements.md` (EARS-style: accounts, gifts, sending, arrivals, strays, loft screen), `design.md` (data model, lazy flights, auth, block/report, hardening) and `tasks.md` (checklist).

How it went, honestly: the very first build was vibe coded from the conversation. Right after it worked, Kiro wrote the spec to pin down the rules the code had settled (for example "a flight lands exactly once"). From then on every feature went spec first: three languages, world cities, the security pass, block and report. The spec paid off when tests were written: each integration test maps to a requirement, and the property tests name the requirement they protect (`R1`, `R3`, `R4`).

Compared with pure vibe coding, the spec stopped rules from drifting. "A pigeon only flies home" is one line in the spec, and every later feature (gifts, strays, adoption, ravens) was checked against it.

## Steering docs
`.kiro/steering/` has `product.md`, `tech.md` and `structure.md`, all `inclusion: always`. The strategy that made the biggest difference was writing **rules, not descriptions**:
- "Pure rules live in `game.ts` and must stay free of I/O" kept the game logic testable.
- "Landing is idempotent: claim the flight with `UPDATE ... WHERE resolved = false RETURNING`" became the pattern later reused for every pigeon move in the security pass.
- "Every string lives in `src/lib/i18n.ts`; never hardcode copy" kept English, Spanish and Portuguese complete.
- "Never commit secrets" and the GeoNames credit rule keep the public repo clean.

## Property-based testing (PBT)
`src/lib/game.pbt.test.ts` uses fast-check for eight properties: distance is symmetric and bounded, a longer trip never lands sooner, night never makes a flight safer, messages are one line and cleaning is idempotent, ghost letters keep their length and spaces, a seal typed with any case or spacing still opens the loft, search folding is stable, moon and night are always valid.

**It caught a real bug the unit tests missed.** Our first generator never produced text long enough to hit the 140-character cap; after making it build long, word-and-space text, fast-check found a message whose cut at 140 left a trailing space, so cleaning it twice gave a different result. The fix is one `trimEnd()` in `cleanMessage`.

## Parallel subagents (Kiro Crew)
The cozy-house rebuild was split into three workstreams that ran at the same time, each in its own git worktree so they never touched each other's files:
- **A — server** (this session): hatching, painting, friends, send-to-a-friend, the ghost unlock, loft-view data.
- **B — UI** (a `kirocrew-worker` subagent): the one-scene house, the painter and the two-half arrival view, plus the three-language strings.
- **C — tests** (a second `kirocrew-worker` subagent): property tests for appearance and growth, and PGlite integration tests for the server.

The key to parallelising safely was committing the **contracts first** (`src/lib/appearance.ts`, the growth helpers in `game.ts`, the new columns, the error and note keys) and giving each workstream a written file ownership list in `.kiro/specs/cozy-house/`. The test subagent wrote its integration tests against the server signatures while the server itself was still stubbed, so the tests were ready the moment the implementation landed. Final result: 96 tests pass, type check clean, production build clean.

## Agent hooks, MCP, custom agents, Kiro powers
No agent hooks, MCP servers or Kiro powers in this project. We spent the time on spec-driven development, steering, property-based testing and parallel subagents instead.

## Verification Kiro ran itself
TypeScript strict, 27 Vitest tests (unit, property-based, and integration tests on an embedded Postgres), `next build`, form walkthroughs over real HTTP, a headless-Chrome check of the city picker under the production CSP, and `npm audit` (0 vulnerabilities).
