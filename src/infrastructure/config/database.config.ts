import type { DataSourceOptions } from 'typeorm';
import { validateDatabaseUrl } from './environment';

type PostgresOptions = Extract<DataSourceOptions, { type: 'postgres' }>;

export function createDatabaseOptions(
  url: unknown,
  field = 'DATABASE_URL',
): PostgresOptions {
  const parsed = new URL(validateDatabaseUrl(url, field));
  parsed.searchParams.delete('sslmode');
  return {
    type: 'postgres',
    url: parsed.toString(),
    ssl: { rejectUnauthorized: true },
    synchronize: false,
    migrationsRun: false,
    entities: [],
    migrations: [],
    logging: false,
  };
}

export function createMigrationOptions(directUrl: unknown): PostgresOptions {
  const result = createDatabaseOptions(directUrl, 'DIRECT_DATABASE_URL');
  const parsed = new URL(result.url!);
  if (parsed.hostname.includes('-pooler.'))
    throw new Error('DIRECT_DATABASE_URL must use the direct endpoint');
  return result;
}
