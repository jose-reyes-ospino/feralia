# Tasks: the cozy house

Three workstreams run in parallel, each in its own git worktree and its own files. Contracts are committed first.

- [x] 0. Contracts: `appearance.ts`, growth rules in `game.ts`, new columns, error and note keys (main agent)

## A. Server (main agent) — `world.ts`, `actions.ts`
- [ ] A1. `hatchEggs` with guarded `last_hatch_at`
- [ ] A2. `paintPigeon` + `paintAction`
- [ ] A3. `friendsOf`, `sendToFriend` + `sendToFriendAction`
- [ ] A4. Arrivals at a friend's loft leave the pigeon `away`
- [ ] A5. Ghost unlock on full-moon adoption
- [ ] A6. `loftView`: growth, friends, appearances, inbox pigeon

## B. UI components (UI subagent) — `src/app/house/*`, UI strings in `i18n.ts`
- [ ] B1. `Dove` renderer from `COLORS`
- [ ] B2. `HouseScene`: sky, house, dovecote nests by tier, egg + countdown, roof visitors, flights, mailbox, signpost, menus
- [ ] B3. `Painter`
- [ ] B4. `Arrival` two-half view
- [ ] B5. Strings in en / es / pt

## C. Tests (test subagent) — new test files only
- [ ] C1. Appearance properties
- [ ] C2. Growth properties
- [ ] C3. Server integration tests (friends, send-to-friend, paint, hatching)

## D. Integration (main agent, after A–C)
- [ ] D1. `page.tsx` renders the scene; cozy theme in `globals.css`
- [ ] D2. All tests, type check, production build, browser check
- [ ] D3. Docs: README, KIRO_USAGE, steering
