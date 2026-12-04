# Design: the cozy house

## Contracts (already in the repo; do not change their shape)
- `src/lib/appearance.ts`: `Appearance`, the id lists, `COLORS`, `parseAppearance(input, { allowLocked })`, `storedAppearance(value)`, `randomAppearance(rand)`, `DEFAULT_APPEARANCE`, `LOCKED_PLUMAGES`.
- `src/lib/game.ts`: `NEST_TIERS`, `MAX_PIGEONS`, `hatchHours()`, `loftLevel(flock)`, `hatchesDue(lastHatchAt, now, hours, scale, room)`, `isFullMoon(phase)`.
- `src/lib/schema.ts`: `pigeons.appearance` (jsonb), `lofts.last_hatch_at`, `lofts.ghost_unlocked`.
- `src/lib/i18n.ts`: error keys `badLook`, `lockedLook`, `notFriend`; note keys `painted`, `sentToFriend`.

## Server (workstream A, owner: main agent)
Files: `src/lib/world.ts`, `src/app/actions.ts`.
- `hatchEggs(db, loft, now?)`: count flock (`home_loft_id = loft`), compute `hatchesDue` with room `MAX_PIGEONS - flock`; guarded update `lofts.last_hatch_at` (where it still equals the old value) then insert hatchlings with `randomAppearance()`.
- `paintPigeon(db, loft, pigeonId, raw)`: `parseAppearance(raw, { allowLocked: loft.ghostUnlocked })`; only pigeons with `home = current = loft` and `state = home`.
- `friendsOf(db, loft)`: lofts linked as in R3.1, excluding haunted and blocked.
- `sendToFriend(db, loft, pigeonId, friendId, message)`: friend check, guarded move to `flying`, flight `to = friend`, outcome as usual.
- `resolveDueFlights`: on arrive, `state = to === home ? "home" : "away"` and the letter goes to `to`.
- `careForStray`: on adoption under a full moon set `lofts.ghost_unlocked = true`.
- `loftView` adds: `growth { level, nests, flock, nextHatchAt }`, `friends [{ id, name, city }]`, each pigeon's parsed `appearance`, and each inbox row's `pigeon { id, name, appearance } | null`.
- Actions: `paintAction` (fields `pigeon, plumage, pattern, neck, scarf, ring`), `sendToFriendAction` (fields `pigeon, friend, message`).

## UI components (workstream B, owner: UI subagent)
Files (new, presentational, props only, no server imports except types): `src/app/house/dove.tsx`, `src/app/house/house-scene.tsx`, `src/app/house/painter.tsx`, `src/app/house/arrival.tsx`, `src/app/house/house.css`.
- `<Dove appearance size? flip? ghostGlow? />`: the rock-dove SVG from the design artifact, coloured from `COLORS`.
- `<HouseScene ... />`: the scene. Props carry plain data and the server actions to call (passed from the page), and translated strings.
- `<Painter pigeon appearance unlockedGhost action labels />`: the painting panel; submits a form to `paintAction`.
- `<Arrival letter pigeon labels replyAction ... />`: the two-half arrival view.
- Palette: plum night `#1f1530`→dusk `#c46f5a`, candle `#ffd58a`, pumpkin `#d9692f`, moss `#5f7d4e`, wood `#6b4630`, paper `#f3e6d0`, berry `#b5546b`. Cozy, warm light; no neon.
- Strings: added to `src/lib/i18n.ts` in all three languages by this workstream only.

## Page integration (main agent, after A and B)
`src/app/page.tsx` renders `<HouseScene>` as the whole home; the old panels go away. `globals.css` switches the theme to the cozy palette.

## Tests (workstream C, owner: test subagent)
New files only: `src/lib/appearance.test.ts`, `src/lib/growth.pbt.test.ts`, `src/lib/cozy.world.test.ts`.
- Properties for `parseAppearance` (only allowlisted values pass, locked rule, extra keys dropped, junk never throws), `randomAppearance` (always parses, never locked), `loftLevel` and `hatchesDue` (monotonic, never over room, `nextAt` null only when full).
- Integration tests on PGlite for the server workstream against the signatures above (friend checks, send-to-friend round trip, paint validation, hatching idempotency).

## Security notes
No new secrets. No user-supplied colour or HTML is ever stored: only ids from fixed lists. All new ids are UUID-checked in actions. Friends are computed on the server.
