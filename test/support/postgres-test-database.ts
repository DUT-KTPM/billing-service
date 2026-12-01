import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { InvoiceOrmEntity } from '../../src/infrastructure/persistence/entities/invoice.orm-entity';
import { CreateInvoices1796083200000 } from '../../src/infrastructure/persistence/migrations/1796083200000-create-invoices';

/** Never load .env or fall back to the application's DATABASE_URL. */
export function postgresTestDatabase(): {
  database: DataSource;
  schema: string;
} {
  let url: URL;
  try {
    url = new URL(process.env.BILLING_TEST_DATABASE_URL ?? '');
  } catch {
    throw new Error(
      'Set BILLING_TEST_DATABASE_URL to an isolated local billing_test database',
    );
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/billing_test' ||
    url.search
  )
    throw new Error(
      'DB tests require a loopback billing_test database, with no URL options',
    );

  const schema = `billing_test_${randomUUID().replaceAll('-', '')}`;
  const database = new DataSource({
    type: 'postgres',
    url: url.toString(),
    schema,
    // Plaintext is allowed only for this isolated loopback test database.
    ssl: false,
    synchronize: false,
    migrationsRun: false,
    logging: false,
    entities: [InvoiceOrmEntity],
    migrations: [CreateInvoices1796083200000],
    extra: { max: 8 },
  });
  return { database, schema };
}
