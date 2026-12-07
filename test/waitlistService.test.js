import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWaitlistService } from '../src/services/waitlistService.js';
import { createClock } from '../src/lib/clock.js';

const now = new Date('2026-12-01T12:00:00.000Z');

test('joins a sold-out tier in order, and refuses a tier with seats left or a second join', () => {
  const waitlist = createWaitlistService({ clock: createClock({ start: now }) });
  assert.equal(waitlist.join('tier-1', 'user-a', 1, 0).position, 1);
  assert.equal(waitlist.join('tier-1', 'user-b', 1, 0).position, 2);
  assert.throws(() => waitlist.join('tier-1', 'user-a', 1, 0), { code: 'ALREADY_ON_WAITLIST' });
  assert.throws(() => waitlist.join('tier-2', 'user-a', 1, 1), { code: 'NOT_SOLD_OUT' });
});

test('offers a freed seat to the first person only, and an expired offer passes to the next person', () => {
  const clock = createClock({ start: now });
  const waitlist = createWaitlistService({ clock, offerMs: 60 * 1000 });
  waitlist.join('tier-1', 'user-a', 1, 0);
  waitlist.join('tier-1', 'user-b', 1, 0);
  waitlist.join('tier-1', 'user-c', 1, 0);
  const offer = waitlist.offerNext('tier-1', 1);
  assert.equal(offer.userId, 'user-a');
  assert.equal(waitlist.offerNext('tier-1', 1).userId, 'user-a');
  clock.advance(61 * 1000);
  assert.throws(() => waitlist.accept('tier-1', 'user-a'), { code: 'OFFER_EXPIRED' });
  const next = waitlist.offerNext('tier-1', 1);
  assert.equal(next.userId, 'user-b');
  assert.equal(waitlist.accept('tier-1', 'user-b').userId, 'user-b');
});