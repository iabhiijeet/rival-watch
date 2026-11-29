import 'dotenv/config';

import { createDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { demoCompanyUrl } from '../src/repositories/demo-seed.js';

const db = createDatabase(env.DATABASE_URL);
try {
  await db.$connect();
  const demo = await db.company.findUnique({ where: { websiteUrl: demoCompanyUrl } });
  if (!demo) {
    console.info('No demo workspace was found; nothing was removed.');
  } else {
    // Related competitors, pages, snapshots, changes, alerts, and schedules cascade.
    await db.company.delete({ where: { id: demo.id } });
    console.info('Removed the synthetic RivalWatch Demo workspace and its related records.');
  }
} finally {
  await db.$disconnect();
}
