# Security checklist

- [x] No secret is committed to Git; real values live in `.env`, which is not committed.
- [x] `.env.example` lists the needed variables with placeholder values only.
- [x] Ticket codes are signed with HMAC-SHA256 using `TICKET_SECRET`,
      a different secret from the login secret (`AUTH_SECRET`).
- [x] The ticket code contains only the booking reference and issue time —
      no name, no email, no personal data.
- [x] Check-in is staff-only; attendees get `FORBIDDEN`.
- [x] Forged or edited ticket codes are rejected (signature check with
      `timingSafeEqual`).
- [x] Wrong-event, refunded/cancelled and already-checked-in codes are rejected.
- [x] Two simultaneous scans of the same code admit exactly one person.
- [x] Security headers are sent on API responses: `x-content-type-options: nosniff`,
      `x-frame-options: DENY`, `referrer-policy: no-referrer`,
      `content-security-policy: default-src 'self'`.
- [x] Rate limiting: more than 100 requests per minute per IP to
      `/api/auth/login` or `/api/checkin` returns `429 RATE_LIMITED`.
- [x] Automated tests run on every push and pull request (GitHub Actions).