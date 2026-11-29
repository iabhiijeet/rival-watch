import 'dotenv/config';

import { createDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { importSharkTankStartups } from '../src/repositories/shark-tank-import.js';

const db = createDatabase(env.DATABASE_URL);
try {
  await db.$connect();
  const count = await importSharkTankStartups(db);
  console.info(`Shark Tank India dataset ready: ${count} startups in PostgreSQL.`);
} finally {
  await db.$disconnect();
}
