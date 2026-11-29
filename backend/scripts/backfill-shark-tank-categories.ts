import 'dotenv/config';

import { createDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { backfillSharkTankIdeaCategories } from '../src/repositories/shark-tank-import.js';

const db = createDatabase(env.DATABASE_URL);
try {
  await db.$connect();
  const updated = await backfillSharkTankIdeaCategories(db);
  console.info(
    updated === 0 ? 'All startups already had idea tags.' : `Tagged ${updated} startups.`,
  );
} finally {
  await db.$disconnect();
}
