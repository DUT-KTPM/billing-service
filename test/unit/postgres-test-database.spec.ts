import { postgresTestDatabase } from '../support/postgres-test-database';

describe('DB test isolation', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it('never falls back to the runtime URL', () => {
    delete process.env.BILLING_TEST_DATABASE_URL;
    process.env.DATABASE_URL =
      'postgresql://example.invalid/neondb?sslmode=verify-full';
    expect(() => postgresTestDatabase()).toThrow(
      'Set BILLING_TEST_DATABASE_URL',
    );
  });

  it.each([
    'postgresql://example.invalid/billing_test',
    'postgresql://127.0.0.1/neondb',
    'postgresql://127.0.0.1/billing_test?options=unsafe',
  ])('refuses an unsafe test target', (url) => {
    process.env.BILLING_TEST_DATABASE_URL = url;
    expect(() => postgresTestDatabase()).toThrow(
      'loopback billing_test database',
    );
  });
});
