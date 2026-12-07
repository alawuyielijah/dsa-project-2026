import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../src/repositories/memory.js';
import { createEventService } from '../src/services/eventService.js';
import { createBookingService } from '../src/services/bookingService.js';
import { createMockPaymentGateway } from '../src/lib/mockPaymentGateway.js';
import { createClock } from '../src/lib/clock.js';
import { runMaintenance } from '../src/jobs/maintenance.js';

const now = new Date('2026-12-01T12:00:00.000Z');

async function setup() {
  const clock = createClock({ start: now });
  const repository = createMemoryRepository();
  const events = createEventService({ repository });
  const bookings = createBookingService({ repository, paymentGateway: createMockPaymentGateway(), now: () => clock.now() });
  const event = await events.createEvent('org-1', { title: 'Test Event', city: 'Lagos', startsAt: '2027-06-01T17:00:00.000Z' });
  const tier = await events.addTier('org-1', event.id, { name: 'General', priceCents: 5000, capacity: 1 });
  await events.publishEvent('org-1', event.id);
  return { clock, repository, bookings, tier };
}

test('a pending booking older than 10 minutes expires and frees its seat', async () => {
  const { clock, repository, bookings, tier } = await setup();
  const booking = await bookings.book('user-1', { tierId: tier.id, quantity: 1 });
  assert.equal(booking.status, 'pending');
  assert.equal((await repository.findTier(tier.id)).sold, 1);
  clock.advance(11 * 60 * 1000);
  const expired = await runMaintenance({ repository, clock });
  assert.equal(expired.length, 1);
  assert.equal(expired[0].status, 'cancelled');
  assert.equal((await repository.findTier(tier.id)).sold, 0);
});

test('a pending booking younger than 10 minutes does not expire', async () => {
  const { clock, repository, bookings, tier } = await setup();
  const booking = await bookings.book('user-1', { tierId: tier.id, quantity: 1 });
  clock.advance(5 * 60 * 1000);
  const expired = await runMaintenance({ repository, clock });
  assert.equal(expired.length, 0);
  assert.equal((await repository.findBookingByReference(booking.reference)).status, 'pending');
});

test('paying an expired booking is refused with BOOKING_EXPIRED', async () => {
  const { clock, repository, bookings, tier } = await setup();
  const booking = await bookings.book('user-1', { tierId: tier.id, quantity: 1 });
  clock.advance(11 * 60 * 1000);
  await runMaintenance({ repository, clock });
  await assert.rejects(() => bookings.pay('user-1', booking.reference, { paymentToken: 'tok_success' }), { code: 'BOOKING_EXPIRED' });
});