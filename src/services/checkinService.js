import { DomainError } from '../domain/errors.js';
import { assertTransition } from '../domain/bookingStateMachine.js';
import { verifyTicketToken } from '../lib/ticketToken.js';

export function createCheckinService({ repository, secret, now = () => new Date() } = {}) {
  const inProgress = new Set();

  async function checkin({ token, eventId }) {
    const payload = verifyTicketToken(token, secret);
    if (!payload) throw new DomainError('INVALID_TICKET', 'This ticket code is not valid');
    if (inProgress.has(payload.reference)) {
      throw new DomainError('ALREADY_CHECKED_IN', 'This ticket has already been checked in');
    }
    inProgress.add(payload.reference);
    try {
      const booking = await repository.findBookingByReference(payload.reference);
      if (!booking) throw new DomainError('NOT_FOUND', 'Booking not found');
      if (eventId && booking.eventId !== eventId) {
        throw new DomainError('INVALID_TICKET', 'This ticket is for a different event');
      }
      if (booking.status === 'checked_in') {
        throw new DomainError('ALREADY_CHECKED_IN', 'This ticket has already been checked in');
      }
      assertTransition(booking.status, 'checked_in');
      const checkedIn = { ...booking, status: 'checked_in', checkedInAt: now().toISOString() };
      const saved = await repository.updateBooking(checkedIn);
      return saved;
    } finally {
      inProgress.delete(payload.reference);
    }
  }

  return { checkin };
}