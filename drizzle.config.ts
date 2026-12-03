import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

// ENV_FILE=.env.neon npm run db:migrate  targets another database without touching .env.local
config({ path: process.env.ENV_FILE ?? '.env.local' });

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL! },
  strict: true,
  verbose: true,
});
