import { systemClock } from '../lib/clock.js';

export async function runMaintenance({ repository, clock = systemClock, holdMs = 10 * 60 * 1000, waitlistService } = {}) {
  const now = clock.now();
  const bookings = await repository.listBookings();
  const expired = [];
  for (const booking of bookings) {
    if (booking.status !== 'pending') continue;
    const ageMs = now.getTime() - new Date(booking.createdAt).getTime();
    if (ageMs <= holdMs) continue;
    await repository.releaseSeats(booking.tierId, booking.quantity);
    const cancelled = { ...booking, status: 'cancelled', cancelledAt: now.toISOString(), expiredAt: now.toISOString() };
    await repository.updateBooking(cancelled);
    let waitlistOffer;
    if (waitlistService) {
      waitlistOffer = waitlistService.offerNext(booking.tierId, booking.quantity);
    }
    expired.push({ ...cancelled, waitlistOffer });
  }
  return expired;
}