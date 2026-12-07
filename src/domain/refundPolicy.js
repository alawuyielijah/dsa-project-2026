import { DomainError } from './errors.js';

export function calculateRefund({ amountCents, startsAt, now }) {
  const start = new Date(startsAt);
  const current = new Date(now);
  if (start <= current) {
    throw new DomainError('EVENT_STARTED', 'Event has already started');
  }
  const days = (start - current) / (24 * 60 * 60 * 1000);
  if (days >= 7) return amountCents;
  if (days >= 2) return Math.floor(amountCents / 2);
  return 0;
}