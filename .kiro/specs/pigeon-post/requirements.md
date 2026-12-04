# Requirements: pigeon post

## 1. Anonymous loft
- WHEN a visitor has no key THE SYSTEM SHALL show a form to name a loft and pick a city.
- WHEN the form is sent THE SYSTEM SHALL create an anonymous user, a loft, four pigeons born there, a browser key, and show a six-word seal once.
- WHEN a visitor enters a valid seal THE SYSTEM SHALL issue a new key and revoke all old keys for that user.
- THE SYSTEM SHALL allow at most 5 restore attempts per IP per hour.

## 2. Gifts
- WHEN a player cages a pigeon born in their loft THE SYSTEM SHALL create a single-use gift link.
- WHEN another player opens the link THE SYSTEM SHALL move the pigeon to their loft as `away`.
- A visitor without a loft opening a gift link SHALL be able to create a loft and claim it in one step.
- A player SHALL NOT claim their own gift. A cancelled gift returns the pigeon home.

## 3. Sending
- A player SHALL only release pigeons whose home is another loft (`away` or `stray`).
- THE SYSTEM SHALL compute arrival from the great-circle distance at 70 km/h, divided by `TIME_SCALE`, minimum 30 s.
- THE SYSTEM SHALL decide the outcome at departure: lost (8%, 15% at night), raven (4%), else arrive.
- Messages SHALL be at most 140 characters, single line.

## 4. Arrivals
- WHEN arrival time passes THE SYSTEM SHALL land the flight exactly once.
- arrive: pigeon home, letter to home loft.
- raven: pigeon home, letter to a random other loft as "left by a raven".
- lost with a landing loft: pigeon becomes a stray there with its letter.
- lost with nowhere to land: arrival takes 3×; pigeon comes home as a ghost with a faded letter.

## 5. Strays
- A player SHALL be able to care for a stray at most once per hour (scaled). After 3 cares it is adopted: its home becomes the player's loft.
- A player SHALL be able to release a stray home with a message, contacting its owner.
- Every new loft SHALL receive a stray from "El Palomar de la Colina" 45 s after creation.

## 5b. Release into the fog
- A player SHALL be able to release a pigeon born in their loft, at home, with a non-empty message.
- THE SYSTEM SHALL land it at a random other player loft as a stray carrying the message, after the flight time to that loft.
- WHEN a player has a stray in their loft THE SYSTEM SHALL offer "Reply" on its letter; replying sends the stray home with the reply.
- WHEN no other loft exists THE SYSTEM SHALL refuse with a message instead of losing the pigeon.

## 6. Loft screen
- A night scene shows the loft with every pigeon in it perched; tapping one jumps to its card.
- Outgoing flights cross the sky at their real progress. Incoming flights show only as a sign in the sky.
- WHEN an unread letter arrives that this browser has not seen THE SYSTEM SHALL play an arrival animation once and show the letter, with a still version under reduced motion.
- Shows pigeons in the loft, own pigeons elsewhere, open gifts, letters (unread first), outgoing flights with live countdown, and a count of incoming flights without details.
- Shows city, moon phase and whether it is night.
