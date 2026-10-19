import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { verifyContextSignature } from './webhook-signature.js';

describe('Context.dev webhook signatures', () => {
  const now = Date.UTC(2026, 9, 19, 12);
  const timestamp = String(now / 1_000);
  const body = Buffer.from('{ "event": "change.detected" }');
  const secret = 'test-signing-secret';
  const sign = (time: string) =>
    `t=${time},v1=${createHmac('sha256', secret).update(`${time}.`).update(body).digest('hex')}`;

  it('uses the exact raw bytes and rejects tampering', () => {
    expect(verifyContextSignature(body, sign(timestamp), secret, now)).toBe(true);
    expect(
      verifyContextSignature(
        Buffer.from('{"event":"change.detected"}'),
        sign(timestamp),
        secret,
        now,
      ),
    ).toBe(false);
  });

  it('rejects stale, future, malformed, and ambiguous headers', () => {
    expect(verifyContextSignature(body, sign(String(Number(timestamp) - 301)), secret, now)).toBe(
      false,
    );
    expect(verifyContextSignature(body, sign(String(Number(timestamp) + 301)), secret, now)).toBe(
      false,
    );
    expect(verifyContextSignature(body, `t=${timestamp},v1=not-hex`, secret, now)).toBe(false);
    expect(verifyContextSignature(body, `${sign(timestamp)},t=${timestamp}`, secret, now)).toBe(
      false,
    );
  });
});
