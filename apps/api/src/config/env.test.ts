import { describe, expect, it } from 'vitest';

import { parseEnv } from './env.js';

describe('API environment', () => {
  it('allows local startup without integration credentials', () => {
    const config = parseEnv({ MISTRAL_API_KEY: '', NVIDIA_API_KEY: '' });
    expect(config.PORT).toBe(4000);
    expect(config.MISTRAL_API_KEY).toBeUndefined();
    expect(config.NVIDIA_API_KEY).toBeUndefined();
  });

  it('reports invalid origins and ports with variable names', () => {
    expect(() => parseEnv({ CORS_ORIGINS: '*' })).toThrow(/CORS_ORIGINS/);
    expect(() => parseEnv({ PORT: '0' })).toThrow(/PORT/);
  });
  it('accepts explicitly configured HTTPS provider, callback, and Slack URLs', () => {
    const config = parseEnv({
      NVIDIA_BASE_URL: 'https://integrate.api.nvidia.com/v1',
      CONTEXT_WEBHOOK_URL: 'https://webhooks.example/webhooks/context',
      SLACK_WEBHOOK_URL: 'https://hooks.slack.com/services/example/test/key',
    });
    expect(config.NVIDIA_BASE_URL).toBe('https://integrate.api.nvidia.com/v1');
    expect(() => parseEnv({ NVIDIA_BASE_URL: 'http://insecure.example/v1' })).toThrow(
      /NVIDIA_BASE_URL/,
    );
  });
});
