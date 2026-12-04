---
inclusion: always
---

# Product: El Palomar Maldito

A spooky, multiplayer carrier-pigeon post for Kiroween 2026 (Resurrection category: pigeon post is a dead technology).

## The one rule
A pigeon always comes back home. Every feature follows from this.

- You send your own pigeons out: to a friend, into the fog, or as a gift.
- Whoever has your pigeon can write to you: it flies home carrying their letter.
- More pigeons means more friends you can write to at once, so the flock grows over time (eggs hatch).
- Pigeons are painted by their owner; friends see them exactly like that when they land.

## Look and feel
Cozy spooky: a warm house at dusk with its dovecote, candlelit windows, fog, fireflies. One scene is the whole home screen. No neon.

## Spooky layer
- Strays: lost pigeons land in a stranger's loft carrying someone else's letter.
- Ghosts: a pigeon lost with nowhere to land comes home much later, with a faded letter.
- Ravens: steal letters and drop them in a random loft.
- Night flights get lost more often. The moon phase is shown.
- New players receive a stray from "El Palomar de la Colina", a loft with no owner.

## Principles
- No login. Anonymous accounts with a recovery phrase ("el sello").
- City only, never an exact location.
- Short messages (140 chars). Real-time flights at 70 km/h; `TIME_SCALE` speeds demos.
- UI in English, Spanish and Portuguese. Every string lives in `src/lib/i18n.ts`; never hardcode copy in components.
- Language: the `palomar_lang` cookie (EN/ES/PT switch), else the browser's Accept-Language, else English.
- Text stored in the database by the game itself (the haunted letter) is a key like `@haunted.welcome`, translated on display.
