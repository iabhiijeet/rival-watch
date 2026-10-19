import { createDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { seedDemo } from '../src/repositories/demo-seed.js';

if (!env.MOCK_CONTEXT || !env.MOCK_LLM || !env.DEMO_MODE) {
  throw new Error('Demo seeding requires DEMO_MODE=true, MOCK_CONTEXT=true, and MOCK_LLM=true');
}
const db = createDatabase(env.DATABASE_URL);
try {
  await seedDemo(db, env.API_PUBLIC_URL);
  console.info('Demo history is ready. Existing demo history was preserved.');
} finally {
  await db.$disconnect();
}
