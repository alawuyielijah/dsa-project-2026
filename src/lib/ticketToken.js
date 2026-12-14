import { createHmac, timingSafeEqual } from 'node:crypto';

function toBase64Url(buffer) {
  return Buffer.from(buffer).toString('base64url');
}

function fromBase64Url(text) {
  return Buffer.from(text, 'base64url');
}

export function signTicketToken({ reference, issuedAt, secret }) {
  if (!secret) throw new Error('TICKET_SECRET is not set');
  const payload = JSON.stringify({ reference, issuedAt });
  const payloadPart = toBase64Url(payload);
  const signature = createHmac('sha256', secret).update(payloadPart).digest();
  return `${payloadPart}.${toBase64Url(signature)}`;
}

export function verifyTicketToken(token, secret) {
  if (!secret) throw new Error('TICKET_SECRET is not set');
  const [payloadPart, signaturePart] = String(token || '').split('.');
  if (!payloadPart || !signaturePart) return null;
  let payload;
  let signature;
  try {
    payload = JSON.parse(fromBase64Url(payloadPart).toString('utf8'));
    signature = fromBase64Url(signaturePart);
  } catch {
    return null;
  }
  const expected = createHmac('sha256', secret).update(payloadPart).digest();
  if (signature.length !== expected.length) return null;
  if (!timingSafeEqual(signature, expected)) return null;
  if (!payload || typeof payload.reference !== 'string' || typeof payload.issuedAt !== 'string') return null;
  return payload;
}