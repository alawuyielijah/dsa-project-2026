import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  FormControl,
  FormControlLabel,
  FormLabel,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
function WaitlistOfferBox({ tierId }) {
  const [offer, setOffer] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const [offerError, setOfferError] = useState('');
  useEffect(() => {
    let alive = true;
    getWaitlistOffer(tierId).then((result) => {
      if (!alive || !result.offer) return;
      setOffer(result.offer);
      setSecondsLeft(Math.max(0, Math.floor((new Date(result.offer.expiresAt) - Date.now()) / 1000)));
    }).catch(() => {});
    return () => { alive = false; };
  }, [tierId]);
  useEffect(() => {
    if (!offer) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) { setOffer(null); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [offer]);
  if (accepted) return <Alert severity="success">Offer accepted. Refresh the page to book your seat.</Alert>;
  if (!offer) return null;
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');
  return (
    <Stack spacing={1}>
      <Alert severity="success">A seat is held for you. It expires in {minutes}:{seconds}.</Alert>
      <Button
        variant="contained"
        onClick={async () => {
          setOfferError('');
          try {
            await acceptWaitlistOffer({ tierId });
            setAccepted(true);
          } catch (e) {
            setOfferError(e.message || 'This offer has expired.');
            setOffer(null);
          }
        }}
      >
        Accept offer
      </Button>
      {offerError ? <Alert severity="error">{offerError}</Alert> : null}
    </Stack>
  );
}
import { acceptWaitlistOffer, createBooking, getWaitlistOffer, joinWaitlist } from '../api/api.js';
import { formatMoney } from '../lib/format.js';

export default function TicketForm({ event, onBooked }) {
  const firstAvailable = event.tiers.find((t) => t.seatsLeft > 0);
  const [tierId, setTierId] = useState(firstAvailable?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);

  if (!firstAvailable) {
  const soldOutTier = event.tiers[0];
  return (
    <Stack spacing={2}>
      <Alert severity="info">This event is sold out.</Alert>
      <WaitlistOfferBox tierId={soldOutTier.id} />
      {joined ? (
        <Alert severity="success">You are on the waitlist at position {joined.position}.</Alert>
      ) : (
        <Button
          variant="outlined"
          disabled={joining || !soldOutTier}
          onClick={async () => {
            setJoining(true);
            setError('');
            try {
              const entry = await joinWaitlist({ tierId: soldOutTier.id, quantity: 1 });
              setJoined(entry);
            } catch (e) {
              setError(e.message || 'Could not join the waitlist.');
            } finally {
              setJoining(false);
            }
          }}
        >
          Join waitlist
        </Button>
      )}
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}

  // Everything below is calculated from state, never stored.
  const tier = event.tiers.find((t) => t.id === tierId);
  const max = Math.min(10, tier.seatsLeft);
  const invalid = !Number.isInteger(quantity) || quantity < 1 || quantity > max;
  const totalCents = invalid ? 0 : tier.priceCents * quantity;

  async function handleSubmit(e) {
    e.preventDefault();
    if (invalid) return;
    setBusy(true);
    setError('');
    try {
      onBooked(await createBooking({ tierId, quantity }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Paper variant="outlined" component="form" onSubmit={handleSubmit} sx={{ p: 3, maxWidth: 560 }}>
      <Stack spacing={3}>
        <FormControl>
          <FormLabel id="tier-label">Ticket type</FormLabel>
          <RadioGroup
            aria-labelledby="tier-label"
            value={tierId}
            onChange={(e) => {
              setTierId(e.target.value);
              setQuantity(1);
            }}
          >
            {event.tiers.map((t) => (
              <FormControlLabel
                key={t.id}
                value={t.id}
                disabled={t.seatsLeft === 0}
                control={<Radio />}
                label={`${t.name} · ${formatMoney(t.priceCents)} · ${t.seatsLeft === 0 ? 'Sold out' : `${t.seatsLeft} left`}`}
              />
            ))}
          </RadioGroup>
        </FormControl>

        <TextField
          label="Quantity"
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          error={invalid}
          helperText={`Choose 1 to ${max}`}
          slotProps={{ htmlInput: { min: 1, max } }}
          sx={{ maxWidth: 200 }}
        />

        <Typography variant="h6" aria-live="polite">
          Total: {formatMoney(totalCents)}
        </Typography>

        {error && <Alert severity="error">{error}</Alert>}

        <Button type="submit" variant="contained" size="large" disabled={invalid || busy}>
          {busy ? 'Reserving…' : 'Book tickets'}
        </Button>
      </Stack>
    </Paper>
  );
}
