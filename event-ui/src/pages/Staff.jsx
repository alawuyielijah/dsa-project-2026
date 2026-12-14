import { useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { checkinTicket } from '../api/api.js';

export default function Staff() {
  const [token, setToken] = useState('');
  const [eventId, setEventId] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">Check-in</Typography>
      <Typography>Paste the attendee's ticket code here to check them in at the door.</Typography>
      <TextField
        label="Ticket code"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        multiline
        fullWidth
      />
      <TextField
        label="Event ID (optional)"
        value={eventId}
        onChange={(e) => setEventId(e.target.value)}
        fullWidth
      />
      <Button
        variant="contained"
        disabled={busy || !token.trim()}
        onClick={async () => {
          setBusy(true);
          setResult('');
          setError('');
          try {
            const booking = await checkinTicket({ token: token.trim(), eventId: eventId.trim() || undefined });
            setResult(`Checked in: ${booking.reference}`);
            setToken('');
          } catch (e) {
            setError(e.message || 'This ticket could not be checked in.');
          } finally {
            setBusy(false);
          }
        }}
      >
        Check in
      </Button>
      {result ? <Alert severity="success">{result}</Alert> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}
    </Stack>
  );
}