import { describe, expect, it } from 'vitest';

import { parseEnv } from './env.js';

describe('API environment', () => {
  it('allows local startup without integration credentials', () => {
    const config = parseEnv({ MISTRAL_API_KEY: '', NVIDIA_API_KEY: '' });
    expect(config.PORT).toBe(4000);
    expect(config.MISTRAL_API_KEY).toBeUndefined();
    expect(config.NVIDIA_API_KEY).toBeUndefined();
  });

  it('accepts the legacy ZenRows key name and js render setting', () => {
    const config = parseEnv({ Zenrow_api: 'zenrows-key', ZENROWS_JS_RENDER: 'true' });
    expect(config.ZENROWS_API_KEY).toBe('zenrows-key');
    expect(config.ZENROWS_PROFILE_API_KEY).toBe('zenrows-key');
    expect(config.ZENROWS_COMPETITOR_API_KEY).toBe('zenrows-key');
    expect(config.ZENROWS_JS_RENDER).toBe(true);
    expect(config.ZENROWS_TIMEOUT_MS).toBe(20_000);
  });

  it('keeps separate ZenRows keys for profiles and competitors', () => {
    const config = parseEnv({
      ZENROWS_PROFILE_API_KEY: 'profile-key',
      ZENROWS_COMPETITOR_API_KEY: 'competitor-key',
    });
    expect(config.ZENROWS_PROFILE_API_KEY).toBe('profile-key');
    expect(config.ZENROWS_COMPETITOR_API_KEY).toBe('competitor-key');
    expect(config.ZENROWS_API_KEY).toBe('profile-key');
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

  it('defaults to live mode in production', () => {
    const config = parseEnv({
      NODE_ENV: 'production',
      CONTEXT_DEV_API_KEY: 'context-key',
      MISTRAL_API_KEY: 'mistral-key',
      NVIDIA_API_KEY: 'nvidia-key',
    });
    expect(config.MOCK_CONTEXT).toBe(false);
    expect(config.MOCK_LLM).toBe(false);
    expect(config.DEMO_MODE).toBe(false);
  });

  it('refuses mocks and demo mode in production', () => {
    const credentials = {
      NODE_ENV: 'production',
      CONTEXT_DEV_API_KEY: 'context-key',
      MISTRAL_API_KEY: 'mistral-key',
      NVIDIA_API_KEY: 'nvidia-key',
    };
    expect(() => parseEnv({ ...credentials, DEMO_MODE: 'true' })).toThrow(/NODE_ENV/);
    expect(() => parseEnv({ ...credentials, MOCK_CONTEXT: 'true' })).toThrow(/NODE_ENV/);
    expect(() => parseEnv({ ...credentials, MOCK_LLM: 'true' })).toThrow(/NODE_ENV/);
  });
});
