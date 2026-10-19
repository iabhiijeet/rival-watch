import { z } from 'zod';

export const jsonValueSchema = z.json();
export type JsonValue = z.infer<typeof jsonValueSchema>;

export const httpUrlSchema = z.url({ protocol: /^https?$/ }).refine((value) => {
  return !/^https?:\/\/[^/?#]*@/i.test(value);
}, 'Use an HTTP(S) URL without credentials');

export const pageKindSchema = z.enum(['pricing', 'changelog', 'careers', 'other']);
export const classificationSchema = z.enum(['noise', 'minor', 'significant']);
export const providerSchema = z.enum(['mistral', 'nvidia']);
export const runKindSchema = z.enum(['onboarding', 'analysis', 'demo', 'chat']);
export const runStatusSchema = z.enum(['queued', 'running', 'completed', 'failed']);
export type PageKind = z.infer<typeof pageKindSchema>;
export type Classification = z.infer<typeof classificationSchema>;
export type LlmProvider = z.infer<typeof providerSchema>;
