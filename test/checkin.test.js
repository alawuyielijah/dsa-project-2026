import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../src/repositories/memory.js';
import { createEventService } from '../src/services/eventService.js';
import { createBookingService } from '../src/services/bookingService.js';
import { createMockPaymentGateway } from '../src/lib/mockPaymentGateway.js';
import { createCheckinService } from '../src/services/checkinService.js';
import { signTicketToken } from '../src/lib/ticketToken.js';

const secret = 'test-ticket-secret';

async function setup() {
  const repository = createMemoryRepository();
  const events = createEventService({ repository });
  const bookings = createBookingService({ repository, paymentGateway: createMockPaymentGateway() });
  const checkin = createCheckinService({ repository, secret });
  const event = await events.createEvent('org-1', { title: 'Test Event', city: 'Lagos', startsAt: '2027-06-01T17:00:00.000Z' });
  const tier = await events.addTier('org-1', event.id, { name: 'General', priceCents: 5000, capacity: 5 });
  await events.publishEvent('org-1', event.id);
  const booking = await bookings.book('user-1', { tierId: tier.id, quantity: 1 });
  await bookings.pay('user-1', booking.reference, { paymentToken: 'tok_success' });
  const token = signTicketToken({ reference: booking.reference, issuedAt: '2026-12-07T12:00:00.000Z', secret });
  return { repository, bookings, checkin, event, booking, token };
}

test('a paid booking checks in once', async () => {
  const { checkin, event, booking, token } = await setup();
  const result = await checkin.checkin({ token, eventId: event.id });
  assert.equal(result.status, 'checked_in');
  assert.equal(result.reference, booking.reference);
});

test('a second scan is rejected', async () => {
  const { checkin, event, token } = await setup();
  await checkin.checkin({ token, eventId: event.id });
  await assert.rejects(() => checkin.checkin({ token, eventId: event.id }), { code: 'ALREADY_CHECKED_IN' });
});

test('a forged token is rejected', async () => {
  const { checkin, event } = await setup();
  const forged = signTicketToken({ reference: 'BK-9999', issuedAt: '2026-12-07T12:00:00.000Z', secret: 'another-secret' });
  await assert.rejects(() => checkin.checkin({ token: forged, eventId: event.id }), { code: 'INVALID_TICKET' });
});

test('a code for a different event is rejected', async () => {
  const { checkin, token } = await setup();
  await assert.rejects(() => checkin.checkin({ token, eventId: 'other-event' }), { code: 'INVALID_TICKET' });
});

test('two simultaneous scans admit exactly one person', async () => {
  const { checkin, event, token } = await setup();
  const results = await Promise.allSettled([
    checkin.checkin({ token, eventId: event.id }),
    checkin.checkin({ token, eventId: event.id }),
  ]);
  const succeeded = results.filter((r) => r.status === 'fulfilled');
  assert.equal(succeeded.length, 1);
});