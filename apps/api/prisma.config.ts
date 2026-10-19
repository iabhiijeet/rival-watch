import 'dotenv/config';

import { defineConfig } from 'prisma/config';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
if (!/^postgres(ql)?:\/\//.test(url)) throw new Error('DATABASE_URL must use PostgreSQL');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node .cache/runtime/prisma/seed.js',
  },
  datasource: { url },
});
