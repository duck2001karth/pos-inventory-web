import './lib/load-project-env.mjs';
import { defineConfig } from 'prisma/config';
import { getDatabaseUrls } from './lib/database-config.mjs';

// Generating the client does not require a database. Any command that connects
// will require a configured datasource; a remote URL in local mode fails closed.
const datasource = process.env.DATABASE_URL || process.env.DIRECT_URL
  ? { url: getDatabaseUrls().direct.toString() }
  : undefined;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource,
});
