import 'dotenv/config';

import { z } from 'zod';

const optionalSecret = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
);

const originSchema = z.url({ protocol: /^https?$/ }).refine((value) => {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}, 'Must be an exact HTTP(S) origin without a path or trailing slash');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((value) => value.split(',').map((origin) => origin.trim()))
      .pipe(z.array(originSchema).min(1)),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    MISTRAL_API_KEY: optionalSecret,
    NVIDIA_API_KEY: optionalSecret,
    CONTEXT_DEV_API_KEY: optionalSecret,
    ZENROWS_API_KEY: optionalSecret,
    ZENROWS_PROFILE_API_KEY: optionalSecret,
    ZENROWS_COMPETITOR_API_KEY: optionalSecret,
    ZENROWS_JS_RENDER: z.stringbool().default(false),
    ZENROWS_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(20_000),
    CONTEXT_WEBHOOK_SECRET: optionalSecret,
    CONTEXT_WEBHOOK_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url({ protocol: /^https$/ }).optional(),
    ),
    MOCK_CONTEXT: z.stringbool().default(true),
    MOCK_LLM: z.stringbool().default(true),
    DEMO_MODE: z.stringbool().default(true),
    LLM_PROVIDER: z.enum(['mistral', 'nvidia']).default('mistral'),
    MISTRAL_MODEL: z.string().min(1).default('mistral-small-latest'),
    NVIDIA_MODEL: z.string().min(1).default('meta/llama-3.3-70b-instruct'),
    LLM_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(5).default(3),
    LLM_RETRY_BASE_MS: z.coerce.number().int().min(1).max(5_000).default(250),
    LLM_TIMEOUT_MS: z.coerce.number().int().min(100).max(120_000).default(30_000),
    SCRAPE_CACHE_TTL_MS: z.coerce.number().int().min(0).max(86_400_000).default(300_000),
    API_PUBLIC_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:4000'),
    SLACK_WEBHOOK_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z
        .url({ protocol: /^https$/ })
        .refine((value) => {
          try {
            return ['hooks.slack.com', 'hooks.slack-gov.com'].includes(new URL(value).hostname);
          } catch {
            return false;
          }
        }, 'Use a Slack incoming-webhook URL')
        .optional(),
    ),
    NVIDIA_BASE_URL: z.url({ protocol: /^https$/ }).default('https://integrate.api.nvidia.com/v1'),
    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\/.+/, 'Must be a PostgreSQL connection URL')
      .default('postgresql://localhost:5432/rivalwatch'),
  })
  .superRefine((config, context) => {
    // Agent web work now runs through ZenRows. Context.dev credentials are
    // optional and only used for monitor lifecycle calls when present.
    if (!config.MOCK_LLM) {
      for (const key of ['MISTRAL_API_KEY', 'NVIDIA_API_KEY'] as const) {
        if (!config[key])
          context.addIssue({
            code: 'custom',
            path: [key],
            message: 'Required for primary/fallback LLM providers when MOCK_LLM=false',
          });
      }
    }
    if (config.DEMO_MODE && (!config.MOCK_CONTEXT || !config.MOCK_LLM)) {
      context.addIssue({
        code: 'custom',
        path: ['DEMO_MODE'],
        message:
          'Demo mode requires MOCK_CONTEXT=true and MOCK_LLM=true; set DEMO_MODE=false for live use',
      });
    }
    if (
      config.NODE_ENV === 'production' &&
      (config.MOCK_CONTEXT || config.MOCK_LLM || config.DEMO_MODE)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['NODE_ENV'],
        message:
          'Production cannot run with mock context, mock LLM, or demo mode; remove those overrides',
      });
    }
  });

function withZenRowsKeyFallbacks(input: NodeJS.ProcessEnv) {
  const legacy = Object.entries(input).find(
    ([key, value]) => /^zenrows?[_-]?api(?:[_-]?key)?$/i.test(key) && Boolean(value),
  )?.[1];
  const fallback =
    input.ZENROWS_API_KEY ||
    legacy ||
    input.ZENROWS_PROFILE_API_KEY ||
    input.ZENROWS_COMPETITOR_API_KEY;
  if (!fallback) return input;
  return {
    ...input,
    ZENROWS_API_KEY: input.ZENROWS_API_KEY || fallback,
    ZENROWS_PROFILE_API_KEY: input.ZENROWS_PROFILE_API_KEY || fallback,
    ZENROWS_COMPETITOR_API_KEY: input.ZENROWS_COMPETITOR_API_KEY || fallback,
  };
}

export function parseEnv(input: NodeJS.ProcessEnv) {
  // Production must never silently serve fixtures or seed demo data. Explicit
  // opt-ins are still validated by the refinement below and will be rejected.
  const normalized = withZenRowsKeyFallbacks(
    input.NODE_ENV === 'production'
      ? { MOCK_CONTEXT: 'false', MOCK_LLM: 'false', DEMO_MODE: 'false', ...input }
      : input,
  );
  const result = envSchema.safeParse(normalized);
  if (!result.success) {
    const issues = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid API environment configuration:\n${issues.join('\n')}`);
  }
  return result.data;
}

export type ApiConfig = z.infer<typeof envSchema>;
export const env = parseEnv(process.env);
