import { validateEnvironment } from '../../src/infrastructure/config/environment';
import {
  createDatabaseOptions,
  createMigrationOptions,
} from '../../src/infrastructure/config/database.config';
import { InvoiceOrmEntity } from '../../src/infrastructure/persistence/entities/invoice.orm-entity';
import { CreateInvoices1796083200000 } from '../../src/infrastructure/persistence/migrations/1796083200000-create-invoices';

describe('configuration boundaries', () => {
  it('defaults to DB-free health without connection credentials', () => {
    expect(validateEnvironment({})).toMatchObject({
      PORT: 3005,
      DATABASE_ENABLED: false,
    });
  });
  it.each(['0', '65536', '3.2', 'bad', ''])(
    'rejects invalid PORT %s',
    (PORT) => {
      expect(() => validateEnvironment({ PORT })).toThrow('PORT');
    },
  );
  it('does not silently accept a misspelled DB flag', () => {
    expect(() => validateEnvironment({ DATABASE_ENABLED: 'yes' })).toThrow(
      'DATABASE_ENABLED',
    );
  });
  it('requires an owned DB URL when enabled without exposing the value', () => {
    expect(() => validateEnvironment({ DATABASE_ENABLED: 'true' })).toThrow(
      'DATABASE_URL is required',
    );
    expect(() => createDatabaseOptions('private-value')).toThrow(
      'DATABASE_URL must be a PostgreSQL URL',
    );
  });
  it('rejects non-TLS URLs and non-neondb targets', () => {
    expect(() =>
      createDatabaseOptions('postgresql://example.invalid/neondb'),
    ).toThrow('requires TLS');
    expect(() =>
      createDatabaseOptions(
        'postgresql://example.invalid/other?sslmode=require',
      ),
    ).toThrow('neondb');
  });
  it('preserves verified TLS and never synchronizes or runs migrations on startup', () => {
    const options = createDatabaseOptions(
      'postgresql://example.invalid/neondb?sslmode=require',
    );
    expect(options).toMatchObject({
      ssl: { rejectUnauthorized: true },
      synchronize: false,
      migrationsRun: false,
      entities: [InvoiceOrmEntity],
      migrations: [CreateInvoices1796083200000],
    });
    expect(options.url).not.toContain('sslmode');
    expect(() =>
      createDatabaseOptions(
        'postgresql://example.invalid/neondb?sslmode=require&sslcert=unsafe',
      ),
    ).toThrow('unsupported TLS');
  });
  it('requires a direct migration endpoint without falling back to runtime URL', () => {
    expect(() => createMigrationOptions(undefined, undefined)).toThrow(
      'DIRECT_DATABASE_URL is required',
    );
    expect(() =>
      createMigrationOptions(
        'postgresql://ep-example-pooler.example.invalid/neondb?sslmode=require',
        'postgresql://ep-example-pooler.example.invalid/neondb?sslmode=require',
      ),
    ).toThrow('direct endpoint');
    expect(
      createMigrationOptions(
        'postgresql://example.invalid/neondb?sslmode=verify-full',
        'postgresql://example.invalid/neondb?sslmode=verify-full',
      ).synchronize,
    ).toBe(false);
  });
  it('accepts matching pooler/direct endpoints and rejects migration on a different project', () => {
    expect(
      createMigrationOptions(
        'postgresql://ep-billing.region.neon.tech/neondb?sslmode=verify-full',
        'postgresql://ep-billing-pooler.region.neon.tech/neondb?sslmode=require',
      ).migrationsRun,
    ).toBe(false);
    expect(() =>
      createMigrationOptions(
        'postgresql://ep-other.region.neon.tech/neondb?sslmode=require',
        'postgresql://ep-billing.region.neon.tech/neondb?sslmode=require',
      ),
    ).toThrow('same owned project');
    expect(() =>
      createMigrationOptions(
        'postgresql://example.invalid/neondb?sslmode=require',
        undefined,
      ),
    ).toThrow('DATABASE_URL is required');
  });
});
