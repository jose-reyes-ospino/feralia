# Requirements: the cozy house

Replaces the neon loft screen with one cozy-spooky scene: a house with its dovecote.
Decided with the owner through three design artifacts (scene, pigeon painting, arrival view).

## R1. The flock grows
- R1.1 THE SYSTEM SHALL hatch one egg every `HATCH_HOURS / TIME_SCALE` hours per loft, lazily (no worker), up to `MAX_PIGEONS` (12) pigeons whose home is that loft.
- R1.2 Open nests come in tiers (`NEST_TIERS` = 6, 9, 12). The level is the tier the flock is in; nests above it are boarded up.
- R1.3 A hatchling gets a random unlocked appearance and a random name.
- R1.4 Hatching SHALL be idempotent under concurrent requests (guarded update on `lofts.last_hatch_at`).

## R2. Painting pigeons
- R2.1 The owner SHALL be able to paint a pigeon born in their loft while it is at home: plumage, wing pattern, neck sheen, scarf, ring.
- R2.2 Every value SHALL come from the fixed lists in `src/lib/appearance.ts`; anything else is rejected (`badLook`).
- R2.3 The `ghost` plumage SHALL be locked until the loft adopts a stray during a full moon (`lockedLook`).
- R2.4 The appearance travels with the pigeon: every screen that shows the pigeon (nest, sky, arrival, gift page) SHALL draw it with its stored appearance.

## R3. Sending pigeons to friends
- R3.1 A friend is a loft you are linked to: you hold one of its pigeons, it holds one of yours, or one of you sent the other a letter (ravens excluded). The haunted loft is never a friend. Blocked lofts are never friends.
- R3.2 The owner SHALL be able to send a pigeon born in their loft, at home, with a non-empty letter, to a friend's loft.
- R3.3 WHEN it arrives THE SYSTEM SHALL leave the pigeon at the friend's loft as `away` and deliver the letter there (same lost/raven risks as any flight).
- R3.4 The friend replies with that same pigeon: it flies home carrying the reply (existing `sendPigeon`).
- R3.5 Releasing into the fog and gifting stay as they are.

## R4. One scene
- R4.1 The home screen SHALL be a single scene: sky, moon, house, dovecote, mailbox, signpost, fog, fireflies.
- R4.2 Your pigeons at home sit in their nests; an egg wobbles in the next empty nest with its countdown; boarded nests show what the next level opens.
- R4.3 Friends' pigeons (and strays) visiting your loft perch on the house roof.
- R4.4 Outgoing flights cross the sky at their real progress with a small envelope.
- R4.5 Tapping a nest pigeon opens: Send to a friend, Release into the fog, Paint, Give away. Tapping a visiting pigeon opens: Reply / Write back, Care (strays).
- R4.6 The mailbox shows the unread count and opens the letters; the signpost opens Invite a friend (gift link).
- R4.7 Under reduced motion every animation stops and the scene stays fully usable.

## R5. Arrival view
- R5.1 WHEN an unread letter arrives that this browser has not seen THE SYSTEM SHALL show the arrival view once: the pigeon big on one half, the letter big on the other half, equal size; stacked on narrow screens.
- R5.2 The pigeon is drawn with its appearance, with its name, plumage and ring on a plate.
- R5.3 The letter shows the text, the sender (or "unknown" for ravens), route and flight time, with Reply with <name>, Keep, Block, Report.
- R5.4 The title depends on the kind: friend letter, stray, ghost.

## R6. Public-repo safety
- R6.1 Every tunable lives in env with a documented default in `.env.example`: `DATABASE_URL`, `SECRET`, `TIME_SCALE`, `HATCH_HOURS`. No secret, URL or personal data in the code.
- R6.2 Every new form field is validated server-side: UUIDs, allowlisted appearance ids, capped message text.
- R6.3 Every pigeon move stays a guarded `UPDATE ... RETURNING`.
- R6.4 Friend checks happen on the server; a crafted loft id that is not a friend is refused (`notFriend`).
- R6.5 English, Spanish and Portuguese for every new string.
