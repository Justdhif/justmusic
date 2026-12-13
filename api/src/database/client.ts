import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema.js';

export type Database = ReturnType<typeof createDb>;

export function createDb(databaseUrl: string) {
  const sql = neon(databaseUrl);
  return drizzle(sql, { schema });
}

export function getOptionalDb(): Database | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  return createDb(url);
}
