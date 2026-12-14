import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { useMyBookings } from '../hooks/useMyBookings.js';
import { formatDate, formatMoney } from '../lib/format.js';
import { useState } from 'react';
import { cancelBooking, getTicketCode } from '../api/api.js';

const STATUS_COLOR = { paid: 'success', checked_in: 'success', pending: 'warning', cancelled: 'default', refunded: 'default' };

function refundCentsFor(booking) {
  const days = (new Date(booking.event.startsAt) - Date.now()) / (24 * 60 * 60 * 1000);
  if (days >= 7) return booking.amountCents;
  if (days >= 2) return Math.floor(booking.amountCents / 2);
  return 0;
}

function CancelBookingButton({ booking }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  if (booking.status !== 'paid' && booking.status !== 'pending') return null;
  if (done) return <Typography variant="body2">Cancelled. Refund: {formatMoney(done.refundAmountCents ?? 0)}</Typography>;
  if (!confirming) return <Button variant="outlined" color="error" size="small" onClick={() => setConfirming(true)}>Cancel booking</Button>;
  const refund = refundCentsFor(booking);
  return (
    <Stack spacing={1}>
      <Typography variant="body2">Cancelling will refund {formatMoney(refund)}.</Typography>
      <Stack direction="row" spacing={1}>
        <Button
          variant="contained"
          color="error"
          size="small"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              const result = await cancelBooking(booking.reference);
              setDone(result);
            } catch (e) {
              setError(e.message || 'Could not cancel this booking.');
            } finally {
              setBusy(false);
            }
          }}
        >
          Confirm cancel
        </Button>
        <Button variant="outlined" size="small" disabled={busy} onClick={() => setConfirming(false)}>Keep booking</Button>
      </Stack>
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}
function TicketCode({ booking }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  if (booking.status !== 'paid' && booking.status !== 'checked_in') return null;
  if (code) {
    return (
      <Stack spacing={1}>
        <Typography variant="body2">Show this code at the door:</Typography>
        <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>{code}</Typography>
      </Stack>
    );
  }
  return (
    <Stack spacing={1}>
      <Button
        variant="contained"
        size="small"
        onClick={async () => {
          setError('');
          try {
            const result = await getTicketCode(booking.reference);
            setCode(result.token);
          } catch (e) {
            setError(e.message || 'Could not get your ticket code.');
          }
        }}
      >
        Show ticket code
      </Button>
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}
export default function MyTickets() {
  const { bookings, status, error } = useMyBookings();

  return (
    <Stack spacing={3}>
      <Typography variant="h4" component="h1">
        My tickets
      </Typography>

      {status === 'loading' && <Typography role="status">Loading your tickets…</Typography>}
      {status === 'error' && <Alert severity="error">Could not load your tickets. {error}</Alert>}
      {status === 'empty' && (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography role="status">You have no tickets yet.</Typography>
          <Button component={RouterLink} to="/" variant="contained">
            Find an event
          </Button>
        </Stack>
      )}

      {status === 'ready' && (
        <Stack component="ul" spacing={2} sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {bookings.map((b) => (
            <Paper key={b.reference} component="li" variant="outlined" sx={{ p: 2 }}>
              <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <Typography variant="h6" component="h2">
                    {b.event.title}
                  </Typography>
                  <Typography color="text.secondary">
                    {b.event.venue}, {b.event.city} · {formatDate(b.event.startsAt)}
                  </Typography>
                  <Typography sx={{ mt: 1 }}>
                    {b.quantity} × {b.tierName} · {formatMoney(b.amountCents)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Reference <strong>{b.reference}</strong>
                  </Typography>
                </div>
                <Chip label={b.status} color={STATUS_COLOR[b.status] ?? 'default'} size="small" />
                <CancelBookingButton booking={b} />
                <TicketCode booking={b} />
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
