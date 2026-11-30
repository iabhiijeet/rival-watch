import 'dotenv/config';

import { env } from '../src/config/env.js';
import { createRuntime } from '../src/config/runtime.js';
import { sharkTankCompetitorBatchRequestSchema } from '../src/shared/index.js';

const args = process.argv.slice(2).filter((arg) => arg !== '--force');
const input = sharkTankCompetitorBatchRequestSchema.parse({
  ...(args[0] ? { limit: Number(args[0]) } : {}),
  force: process.argv.includes('--force'),
});
const runtime = createRuntime(env);

try {
  await runtime.db.$connect();
  const result = await runtime.sharkTank.runCompetitorBatch(input);
  console.info(JSON.stringify(result, null, 2));
} finally {
  await runtime.db.$disconnect();
}
