import type { DataSourceOptions } from 'typeorm';
import { validateDatabaseUrl } from './environment';
import { InvoiceOrmEntity } from '../persistence/entities/invoice.orm-entity';
import { CreateInvoices1796083200000 } from '../persistence/migrations/1796083200000-create-invoices';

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
    entities: [InvoiceOrmEntity],
    migrations: [CreateInvoices1796083200000],
    migrationsTransactionMode: 'all',
    logging: false,
  };
}

export function createMigrationOptions(
  directUrl: unknown,
  runtimeUrl: unknown,
): PostgresOptions {
  const result = createDatabaseOptions(directUrl, 'DIRECT_DATABASE_URL');
  const parsed = new URL(result.url!);
  if (parsed.hostname.includes('-pooler.'))
    throw new Error('DIRECT_DATABASE_URL must use the direct endpoint');
  const runtime = new URL(validateDatabaseUrl(runtimeUrl, 'DATABASE_URL'));
  if (
    parsed.hostname !== runtime.hostname.replace('-pooler.', '.') ||
    (parsed.port || '5432') !== (runtime.port || '5432')
  )
    throw new Error(
      'DIRECT_DATABASE_URL must target the same owned project as DATABASE_URL',
    );
  return result;
}
