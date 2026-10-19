import { z } from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .url({ protocol: /^https?$/ })
    .refine((value) => {
      try {
        const url = new URL(value);
        return !url.username && !url.password && !url.search && !url.hash;
      } catch {
        return false;
      }
    }, 'Must be an HTTP(S) base URL without credentials, a query, or a fragment')
    .default('http://localhost:4000'),
});

export function parsePublicEnv(input: { NEXT_PUBLIC_API_URL?: string | undefined }) {
  const result = publicEnvSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid web environment configuration:\n${issues.join('\n')}`);
  }
  return result.data;
}

// Static property access lets Next.js inline this public value in the browser bundle.
export const env = parsePublicEnv({ NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL });
