import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.js';

function findApiDirectory() {
  let directory = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(directory, 'package.json'))) {
    const parent = dirname(directory);
    if (parent === directory) throw new Error('Could not locate the API package directory');
    directory = parent;
  }
  return directory;
}
export const apiDirectory = findApiDirectory();

export function createDatabase(url: string) {
  return new PrismaClient({ adapter: new PrismaPg(url) });
}
