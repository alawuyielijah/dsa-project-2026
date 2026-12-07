import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateRefund } from '../src/domain/refundPolicy.js';

const now = new Date('2026-12-01T12:00:00.000Z');
const inDays = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

test('7 days or more gives a full refund', () => {
  assert.equal(calculateRefund({ amountCents: 5000, startsAt: inDays(10), now }), 5000);
  assert.equal(calculateRefund({ amountCents: 5000, startsAt: inDays(7), now }), 5000);
});

test('2 days or more gives half back', () => {
  assert.equal(calculateRefund({ amountCents: 5000, startsAt: inDays(3), now }), 2500);
  assert.equal(calculateRefund({ amountCents: 5000, startsAt: new Date(now.getTime() + (6 * 24 + 23) * 60 * 60 * 1000).toISOString(), now }), 2500);
  assert.equal(calculateRefund({ amountCents: 5000, startsAt: inDays(2), now }), 2500);
});

test('under 2 days gives nothing back', () => {
  assert.equal(calculateRefund({ amountCents: 5000, startsAt: inDays(1), now }), 0);
  assert.equal(calculateRefund({ amountCents: 5000, startsAt: new Date(now.getTime() + (1 * 24 + 23) * 60 * 60 * 1000).toISOString(), now }), 0);
});