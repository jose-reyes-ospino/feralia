---
inclusion: always
---

# Product: El Palomar Maldito

A spooky, multiplayer carrier-pigeon post for Kiroween 2026 (Resurrection category: pigeon post is a dead technology).

## The one rule
A pigeon only flies to its home loft. Every feature follows from this.

- To write to someone, you need a pigeon born in their loft.
- Giving away a pigeon born in your loft is giving someone your address.
- When a pigeon delivers, it is back home; the sender must be given another one.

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
