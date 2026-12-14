# AI log

Every time you give an AI tool a significant prompt, add an entry. Three lines each.
"Nothing was wrong" is allowed, but it is rarely true. Your instructor will read this.

## Build 1

### Review: Build 1 domain core
- **What I asked:** Review the existing Build 1 implementation against `docs/build-1.md`.
- **What came back:** The demo, benchmark and current tests passed, but missing organizer and attendee IDs were accepted, malformed event/tier inputs could throw native errors, and very large cent amounts could exceed JavaScript's safe integer range.
- **What was wrong (or "nothing"):** Required input validation was incomplete. Added `DomainError` validation and regression tests, including safe whole-cent arithmetic; invalid bookings leave inventory and the waitlist unchanged.

## Build 2

### Prompt 1: Build 2 prompt (docs/build-2.md)
- **What I asked:**
- **What came back:**
- **What was wrong (or "nothing"):**

## Build 3

### Prompt 1: Architecture, booking state machine and server skeleton
- **What I asked:** Add the Build 3 architecture diagrams, explicit booking transitions, a Node HTTP router and static server, configuration, and tests.
- **What came back:** Added the requested layers and diagrams, state machine, HTTP server and router, start script, and node:test coverage.
- **What was wrong (or "nothing"):** Review and targeted tests found no rule violations; malformed JSON and attempts to serve files outside `public/` return consistent JSON errors.

### Prompt 2:
- **What I asked:**
- **What came back:**
- **What was wrong (or "nothing"):**

## Build 3

### Prompt 1: Build 3 prompt (docs/build-3.md)
- **What I asked:** Add the architecture diagrams, booking state machine, Node HTTP router/server, configuration, startup script, and tests.
- **What came back:** A layered architecture document, explicit booking transitions, static-file HTTP server, `/health` route, startup configuration, and `node:test` coverage.
- **What was wrong (or "nothing"):** The first server draft relied on an implicit response/request property for HEAD handling and had redundant error-status logic; both were simplified. Added a regression test proving static requests cannot escape `public/`.

## Build 4

### Prompt 1: Build 4 prompt (docs/build-4.md)
- **What I asked:** The Build 4 prompt: an in-memory repository, event and booking services, a mock payment gateway, the API routes, `docs/api-examples.md` and API tests that start the real server.
- **What came back:** `src/repositories/memory.js`, `src/services/eventService.js`, `src/services/bookingService.js`, `src/lib/mockPaymentGateway.js`, `src/http/routes.js`, wiring in `src/server.js`, an error-code-to-status map in `src/http/app.js`, `docs/api-examples.md` and `test/api.test.js`.
- **What was wrong (or "nothing"):** In the Build 3 code, every DomainError came back as 400, so `SOLD_OUT` and `NOT_FOUND` would have had the wrong status; added one code-to-status map in `app.js`. The validation helpers lived privately inside `inventory.js`, so reusing them meant moving them to `src/domain/validation.js` rather than copying. Known gap left on purpose: two bookings at the same moment can both take the last seat (Build 5). *(My own review: add what you find when you read the code.)*
- **Rules I was unsure about:** whether `venue` is required (kept optional, as in Build 2); whether a stranger paying someone else's booking should get 403 or 404 (chose 403 `FORBIDDEN`); added `unpublish`, `GET /api/events/:id` and `GET /api/bookings/:reference`, which the prompt did not list but S04 and the curl examples need.

## Build 5

### Prompt 1: move to SQLite and reproduce the problem (docs/build-5.md)
- **What I asked:** `src/db/schema.sql` and `src/db/connection.js` on `node:sqlite`, a SQLite repository with the same methods as `memory.js`, `scripts/seed.js`, and `scripts/oversell-demo.js` firing 50 bookings at the last seat with `Promise.all`.
- **What came back:** The schema (users, events, ticket_tiers, bookings with PRIMARY KEY, FOREIGN KEY, UNIQUE and CHECK, including `CHECK (sold >= 0 AND sold <= capacity)`), `src/repositories/sqlite.js` with prepared `?` statements, the seed and oversell scripts, and `seed`/`oversell` in `package.json`.
- **What was wrong (or "nothing"):** The CHECK on `sold` did **not** catch the bug: every racing request saved `sold = 9 + 1 = 10`, so the column looked right while 50 bookings existed for 1 seat (a lost update). The demo had to count rows in `bookings`, not just read `sold`. SQLite also ignores FOREIGN KEY unless `PRAGMA foreign_keys = ON` is set on every connection. There is no signup yet, so bookings would fail their FOREIGN KEY on `users`; the repository inserts a bare user row the first time an id is seen (`INSERT OR IGNORE`).
- **Rules I was unsure about:** whether `users` should exist before Build 7 (kept it, with name, email and role empty for now).

### Prompt 2: fix it
- **What I asked:** Reserve seats with one atomic UPDATE and use the changed-row count; add `test/oversell.test.js`; show the demo before and after.
- **What came back:** `reserveSeats` and `releaseSeats` in both repositories, `bookingService.book` using `reserveSeats` instead of read-check-write, `cancel` using `releaseSeats`, and the oversell test. Demo before: 50 succeeded, 59 bookings for 10 seats. After: 1 succeeded, 49 `SOLD_OUT`, 10 bookings for 10 seats.
- **Why a lock variable or a second check does not work:** A second check reads the same stale number, because every request can read before any of them writes; checking twice only makes the gap smaller, not gone. A lock variable lives in one Node process, so a second server process (or a script writing to the same database) never sees it, and a forgotten unlock after an error blocks every later booking.
- **What was wrong (or "nothing"):** If saving the booking failed after the seat was taken, the seat stayed taken forever; added a `releaseSeats` in a `catch`. I checked that the test fails without the fix by putting the Build 4 lines back: all 4 oversell tests failed, then passed again with the fix. Known gap for Build 8: two cancel requests at the same moment could both pass the status check (refunds must release seats exactly once).

## Build 8

### Prompt 1: refunds
- What I asked: add a refund rule (100% at 7+ days, 50% at 2+ days, 0 under 2 days, EVENT_STARTED if the event started), add a refund to the mock payment gateway, and wire cancel so a paid booking is refunded and its seats are released once.
- What came back: `calculateRefund` in `src/domain/refundPolicy.js`, a `refund` method on the mock gateway, and cancel in `bookingService.js` that calculates the refund, calls the gateway only if money is due back, and returns `refundAmountCents` and `refundId`.
- What was wrong: the old api test expected a paid cancel to give 409 INVALID_STATE, so I updated it line by line to expect status `refunded` with a full refund; a whole-file paste of that test first broke it with extra `});`, and I undid it with Ctrl+Z and redid it line by line. SQLite `updateBooking` does not save refund columns, so cancel returns the refund amount in the API reply with `{...saved, refundAmountCents, refundId}`; the database itself still does not store it.

### Prompt 2: waitlist
- What I asked: add a clock the code can control, add a waitlist service with join, offerNext and accept, and wire cancel so a freed seat is offered to the first person waiting.
- What came back: `src/lib/clock.js` with `createClock` (now/set/advance) and `systemClock`, `src/services/waitlistService.js` with 15-minute offers, and cancel in `bookingService.js` that calls `offerNext` after freeing seats, wired in `src/server.js`.
- What was wrong: pasting the waitlist block first deleted the `releaseSeats` line in cancel, so the oversell test failed (sold stayed 1, not 0). I put `releaseSeats` back before `let waitlistOffer;` and the oversell tests passed again.

### Prompt 3: expiry
- What I asked: add a way to list all bookings, add a maintenance job that expires pending bookings older than 10 minutes, frees their seats, and refuses payment for an expired booking with BOOKING_EXPIRED, and run the job from the server every 60 seconds.
- What came back: `listBookings()` added to both repositories, `src/jobs/maintenance.js` with `runMaintenance`, a `BOOKING_EXPIRED` check in `pay`, and a `setInterval` timer in `src/server.js`.
- What was wrong: my first maintenance test called `book` with the tier id on its own, but `book` needs an object, so I changed it to `book('user-1', { tierId: tier.id, quantity: 1 })`. Full `npm test` after expiry was 206 pass, 0 fail.

## Build 9 — QR check-in, CI, security (14 Dec 2026)

- Asked for: signed ticket codes, staff check-in, rejection of forged,
  wrong-event and repeated scans, security headers, rate limiting, CI.
- What came back: `ticketToken.js` (HMAC-SHA256, payload is only booking
  reference + issued-at), `checkinService.js`, staff-only
  `POST /api/checkin`, ticket code endpoint for the paid owner,
  Staff check-in page, security headers in `sendJson`, per-IP rate
  limiting on login and check-in, GitHub Actions workflow running
  `npm test` on every push.
- What was wrong / changed: the first check-in route paste did not save
  before the PC went off on 7 Dec, so it was re-added on 14 Dec. There is
  no QR image library in this project, so the ticket code is shown as
  text and staff paste it into the check-in form. Full test suite after
  the security changes: 216 pass, 0 fail.