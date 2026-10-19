import { type JsonValue, jsonValueSchema } from '@rivalwatch/shared';
import type { z } from 'zod';

import { Prisma } from '../generated/prisma/client.js';

export function toDto<T>(schema: z.ZodType<T>, value: unknown): T {
  const serialized: unknown = JSON.parse(JSON.stringify(value));
  return schema.parse(serialized);
}

export function toJson(value: unknown): JsonValue {
  const serialized: unknown = JSON.parse(JSON.stringify(value));
  return jsonValueSchema.parse(serialized);
}

export function databaseJson(value: JsonValue) {
  return value === null ? Prisma.JsonNull : value;
}
