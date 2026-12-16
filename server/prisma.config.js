import fs from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 doesn't read .env by itself. The file lives in the repo root.
const envFile = new URL('../.env', import.meta.url);
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.js' },
  // Read directly, not with env(), so `prisma generate` works without a database.
  datasource: { url: process.env.DATABASE_URL },
});
