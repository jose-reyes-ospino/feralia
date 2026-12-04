# Tasks: the cozy house

Three workstreams run in parallel, each in its own git worktree and its own files. Contracts are committed first.

- [x] 0. Contracts: `appearance.ts`, growth rules in `game.ts`, new columns, error and note keys (main agent)

## A. Server (main agent) — `world.ts`, `actions.ts`
- [x] A1. `hatchEggs` with guarded `last_hatch_at`
- [x] A2. `paintPigeon` + `paintAction`
- [x] A3. `friendsOf`, `sendToFriend` + `sendToFriendAction`
- [x] A4. Arrivals at a friend's loft leave the pigeon `away`
- [x] A5. Ghost unlock on full-moon adoption
- [x] A6. `loftView`: growth, friends, appearances, inbox pigeon

## B. UI components (UI subagent, own worktree) — `src/app/house/*`, UI strings in `i18n.ts`
- [x] B1. `Dove` renderer from `COLORS`
- [x] B2. `HouseScene`: sky, house, dovecote nests by tier, egg + countdown, roof visitors, flights, mailbox, signpost, menus
- [x] B3. `Painter`
- [x] B4. `Arrival` two-half view
- [x] B5. Strings in en / es / pt

## C. Tests (test subagent, own worktree) — new test files only
- [x] C1. Appearance properties
- [x] C2. Growth properties
- [x] C3. Server integration tests (friends, send-to-friend, paint, hatching)

## D. Integration (main agent, after A–C)
- [x] D1. `page.tsx` renders the scene; cozy theme in `globals.css`
- [x] D2. All tests (96), type check, production build, browser check
- [x] D3. Docs: README, KIRO_USAGE, steering
