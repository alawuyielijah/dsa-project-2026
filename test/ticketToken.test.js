import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signTicketToken, verifyTicketToken } from '../src/lib/ticketToken.js';

const secret = 'test-ticket-secret';

test('a signed token verifies and returns the reference', () => {
  const token = signTicketToken({ reference: 'BK-0001', issuedAt: '2026-12-07T12:00:00.000Z', secret });
  assert.deepEqual(verifyTicketToken(token, secret), { reference: 'BK-0001', issuedAt: '2026-12-07T12:00:00.000Z' });
});

test('an edited token is rejected', () => {
  const token = signTicketToken({ reference: 'BK-0001', issuedAt: '2026-12-07T12:00:00.000Z', secret });
  const edited = token.slice(0, -2) + 'xx';
  assert.equal(verifyTicketToken(edited, secret), null);
});

test('a token signed with a different secret is rejected', () => {
  const token = signTicketToken({ reference: 'BK-0001', issuedAt: '2026-12-07T12:00:00.000Z', secret });
  assert.equal(verifyTicketToken(token, 'another-secret'), null);
});