import 'dotenv/config';

import { env } from '../src/config/env.js';
import { createRuntime } from '../src/config/runtime.js';

const limit = Number(process.argv[2] ?? 10);
const force = process.argv.includes('--force');
const runtime = createRuntime(env);

try {
  await runtime.db.$connect();
  const result = await runtime.sharkTankEnrichment.runBatch({ limit, force });
  console.info(JSON.stringify(result, null, 2));
} finally {
  await runtime.db.$disconnect();
}
