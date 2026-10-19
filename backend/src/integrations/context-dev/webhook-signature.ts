import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyContextSignature(
  rawBody: Buffer,
  header: string,
  secret: string,
  now = Date.now(),
): boolean {
  const values = new Map<string, string>();
  for (const piece of header.split(',')) {
    const match = /^\s*(t|v1)=([^,]+?)\s*$/.exec(piece);
    if (!match?.[1] || !match[2] || values.has(match[1])) return false;
    values.set(match[1], match[2]);
  }
  const timestamp = values.get('t');
  const digest = values.get('v1');
  if (!timestamp || !/^\d{1,12}$/.test(timestamp) || !digest || !/^[a-f\d]{64}$/i.test(digest))
    return false;
  if (Math.abs(now / 1_000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest();
  const actual = Buffer.from(digest, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
