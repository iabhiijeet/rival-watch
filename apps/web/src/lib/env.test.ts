import { describe, expect, it } from 'vitest';

import { parsePublicEnv } from './env';

describe('web environment', () => {
  it('reports malformed URLs using a clear configuration error', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_URL: 'invalid' })).toThrow(
      /Invalid web environment configuration.*\n.*NEXT_PUBLIC_API_URL/,
    );
  });

  it('rejects credentials in a browser-visible base URL', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_URL: 'https://secret@example.com' })).toThrow(
      /NEXT_PUBLIC_API_URL/,
    );
  });
});
