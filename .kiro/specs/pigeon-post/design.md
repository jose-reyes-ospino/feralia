# Design: pigeon post

## Data
| Table | Purpose |
|---|---|
| users | anonymous account; `recovery_hash` = HMAC(SECRET, seal) |
| auth_tokens | SHA-256 of each browser key |
| lofts | name, city code, lat/lon; `user_id` null for the haunted loft |
| pigeons | `home_loft_id`, `current_loft_id`, `state` (home, away, stray, gifted, flying), care, ghost |
| flights | from, to (always the pigeon's home), outcome, `landed_loft_id`, `arrives_at`, `resolved` |
| letters | recipient loft, sender loft, kind (letter, stray, ghost, raven) |
| gifts | single-use code for a caged pigeon |
| restore_attempts | rate limiting |

## Lazy flights
No scheduler. `sendPigeon` picks the outcome and landing loft and stores `arrives_at`.
Every loft render calls `resolveDueFlights`, which claims each due flight with a guarded `UPDATE ... RETURNING` so concurrent requests cannot land it twice.
The client only shows countdowns and calls `router.refresh()` when one reaches zero.

## Auth
- Key: 32 random bytes, base64url, `HttpOnly; SameSite=Lax; Secure` (prod), 400 days.
- Seal: six words from a ~190-word list (~46 bits) plus a per-IP limit.
- Seal is shown once via a short-lived HttpOnly cookie, removed when the player confirms.

## Privacy and safety
- City only. Messages capped and stripped of control characters. React escapes all text.
- Incoming flights are not revealed until they land.

## Block and report
- `blocks(blocker, blocked)`: letters from a blocked loft are dropped at delivery and hidden in the inbox.
- `reports`: one per (reporter, reported), keeps the letter text, also blocks.
- A loft reported by `SILENCE_AFTER_REPORTS` (3) distinct lofts is silenced: `canDeliver` drops its letters for everyone.
- The haunted loft and your own letters cannot be blocked. The blocked list shows dates, not names, so a raven letter keeps its secret.

## Hardening
- UUID check on every id from a form; guarded `UPDATE ... RETURNING` for every pigeon move (send, gift, cancel, care).
- Notes are keys, not text. `?regalo=` must match the gift code format. Locale redirect only to same-site paths.
- Per-IP limits in `rate_events`: restore 5/h, create 5/h. In-memory 120/min on `/api/cities`.
- Production headers in `next.config.ts` (CSP, frame-ancestors none, HSTS). Dev skips them so the preview and hot reload work.

## Out of scope for the hackathon
Passkeys, QR transfer, web push, weather from Open-Meteo, CAPTCHA on sign-up, a review screen for reports.
