---
inclusion: always
---

# Structure

```
src/
  app/
    page.tsx            loft screen (or onboarding when there is no account)
    actions.ts          every server action; rule errors become ?nota= messages
    countdown.tsx       client: live countdowns, flight track, auto refresh
    components.tsx      shared server UI (title, new-loft form)
    restaurar/          recover an account with the seal phrase
    regalo/[code]/      claim a gifted pigeon
  lib/
    game.ts             pure rules (distance, flight time, outcomes, fading)
    world.ts            game operations against the database
    auth.ts             anonymous keys, seal phrase, restore
    db.ts schema.ts     database connection and tables
    cities.ts words.ts  static data
.kiro/                  specs and steering used to build this with Kiro
```
