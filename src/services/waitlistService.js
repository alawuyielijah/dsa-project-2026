import { DomainError } from '../domain/errors.js';
import { Queue } from '../domain/waitlistQueue.js';
import { systemClock } from '../lib/clock.js';

export function createWaitlistService({ clock = systemClock, offerMs = 15 * 60 * 1000 } = {}) {
  const queues = new Map();
  const offers = new Map();

  function queueFor(tierId) {
    if (!queues.has(tierId)) queues.set(tierId, new Queue());
    return queues.get(tierId);
  }

  function join(tierId, userId, quantity, seatsLeft) {
    if (seatsLeft > 0) throw new DomainError('NOT_SOLD_OUT', 'There are still seats left for this tier');
    const queue = queueFor(tierId);
    if (queue.toArray().some((entry) => entry.userId === userId)) {
      throw new DomainError('ALREADY_ON_WAITLIST', 'You are already on the waitlist for this tier');
    }
    queue.enqueue({ userId, quantity });
    return { tierId, userId, quantity, position: queue.size };
  }

  function offerNext(tierId, seatsLeft) {
    const current = offers.get(tierId);
    if (current && clock.now() < new Date(current.expiresAt)) return current;
    if (current) offers.delete(tierId);
    const queue = queueFor(tierId);
    const head = queue.peek();
    if (!head || seatsLeft < head.quantity) return undefined;
    queue.dequeue();
    const offer = { tierId, userId: head.userId, quantity: head.quantity, expiresAt: new Date(clock.now().getTime() + offerMs).toISOString() };
    offers.set(tierId, offer);
    return offer;
  }

  function accept(tierId, userId) {
    const current = offers.get(tierId);
    if (!current || current.userId !== userId || clock.now() >= new Date(current.expiresAt)) {
      throw new DomainError('OFFER_EXPIRED', 'This waitlist offer has expired');
    }
    offers.delete(tierId);
    return current;
  }
  function getOffer(tierId, userId) {
  const current = offers.get(tierId);
  if (!current || current.userId !== userId) return undefined;
  if (clock.now() >= new Date(current.expiresAt)) {
    offers.delete(tierId);
    return undefined;
  }
  return current;

}

  return { join, offerNext, accept };
}