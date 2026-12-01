import { randomUUID } from 'node:crypto';
import { DataSource, QueryFailedError } from 'typeorm';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { Invoice } from '../../src/domain/entities/invoice';
import { PaymentMethod } from '../../src/domain/enums/payment-method';
import { BillingDay } from '../../src/domain/value-objects/billing-day';
import { InvoiceConflictError } from '../../src/domain/repositories/invoice.repository.interface';
import { GetDailyRevenueUseCase } from '../../src/application/use-cases/get-daily-revenue.use-case';
import { GetInvoiceUseCase } from '../../src/application/use-cases/get-invoice.use-case';
import { ListInvoicesUseCase } from '../../src/application/use-cases/list-invoices.use-case';
import { CheckoutOrderUseCase } from '../../src/application/use-cases/checkout-order.use-case';
import { PostgresInvoiceRepository } from '../../src/infrastructure/persistence/repositories/postgres-invoice.repository';
import { InvoiceMapper } from '../../src/infrastructure/persistence/mappers/invoice.mapper';
import { InvoiceOrmEntity } from '../../src/infrastructure/persistence/entities/invoice.orm-entity';
import { postgresTestDatabase } from '../support/postgres-test-database';
import { billingFixture, input } from '../support/billing-fixture';

function invoice(
  patch: Partial<ConstructorParameters<typeof Invoice>[0]> = {},
): Invoice {
  return new Invoice({
    id: randomUUID(),
    orderId: randomUUID(),
    checkoutId: randomUUID(),
    tableId: randomUUID(),
    staffId: randomUUID(),
    paymentMethod: PaymentMethod.CASH,
    paidAt: '2026-12-01T00:00:00.000Z',
    items: [{ productName: 'Cà phê', unitPrice: 30000, quantity: 2 }],
    ...patch,
  });
}

describe('PostgresInvoiceRepository (real PostgreSQL)', () => {
  const { database, schema } = postgresTestDatabase();
  const table = `"${schema}"."invoices"`;
  let repository: PostgresInvoiceRepository;
  jest.setTimeout(30000);

  beforeAll(async () => {
    await database.initialize();
    await database.query(`CREATE SCHEMA "${schema}"`);
    await database.runMigrations();
    repository = new PostgresInvoiceRepository(database);
  });

  beforeEach(async () => {
    await database.query(`TRUNCATE ${table}`);
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    if (database.isInitialized) {
      // This generated schema exists only inside the validated local test DB.
      await database.query(`DROP SCHEMA "${schema}" CASCADE`);
      await database.destroy();
    }
  });

  it('applies the migration once and creates only invoices plus TypeORM migration metadata', async () => {
    expect(await database.runMigrations()).toEqual([]);
    const tables: { tablename: string }[] = await database.query(
      'SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY tablename',
      [schema],
    );
    expect(tables.map((row) => row.tablename)).toEqual([
      'invoices',
      'migrations',
    ]);
    const indexes: { indexname: string }[] = await database.query(
      'SELECT indexname FROM pg_indexes WHERE schemaname = $1 AND tablename = $2',
      [schema, 'invoices'],
    );
    expect(indexes.map((row) => row.indexname).sort()).toEqual([
      'idx_invoices_paid_at',
      'pk_invoices',
      'uq_invoices_checkout_id',
      'uq_invoices_order_id',
    ]);
  });

  it('round-trips a committed immutable invoice and finds it by all three identities', async () => {
    const original = invoice();
    await repository.insert(original);
    expect(await repository.findById(original.id)).toEqual(original);
    expect(await repository.findByOrderId(original.orderId)).toEqual(original);
    expect(await repository.findByCheckoutId(original.checkoutId)).toEqual(
      original,
    );
    const stored = await database
      .getRepository(InvoiceOrmEntity)
      .findOneByOrFail({ id: original.id });
    expect(stored.totalAmount).toBe('60000');
    expect(stored.items).toEqual([
      { productName: 'Cà phê', unitPrice: 30000, quantity: 2 },
    ]);
    expect(Object.isFrozen(await repository.findById(original.id))).toBe(true);
  });

  it('returns null, an empty list and exact zero totals when no matching invoices exist', async () => {
    const missing = randomUUID();
    expect(await repository.findById(missing)).toBeNull();
    expect(await repository.findByCheckoutId(missing)).toBeNull();
    expect(await repository.findByOrderId(missing)).toBeNull();
    expect(await repository.list({ page: 1, limit: 20 })).toEqual({
      invoices: [],
      total: 0n,
    });
    expect(
      await repository.aggregateRevenue(
        BillingDay.from('2026-12-01').toRange(),
      ),
    ).toEqual({
      totalRevenue: 0n,
      invoiceCount: 0n,
      cashRevenue: 0n,
      bankTransferRevenue: 0n,
    });
  });

  it.each(['orderId', 'checkoutId'] as const)(
    'rejects a duplicate %s without changing the original invoice',
    async (field) => {
      const original = invoice();
      await repository.insert(original);
      await expect(
        repository.insert(invoice({ [field]: original[field] })),
      ).rejects.toBeInstanceOf(InvoiceConflictError);
      expect(await repository.findById(original.id)).toEqual(original);
      expect((await repository.list({ page: 1, limit: 20 })).total).toBe(1n);
    },
  );

  it.each(['orderId', 'checkoutId'] as const)(
    'allows exactly one winner when concurrent inserts share %s',
    async (field) => {
      const first = invoice();
      const second = invoice({ [field]: first[field] });
      const results = await Promise.allSettled([
        repository.insert(first),
        repository.insert(second),
      ]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      const failed = results.find((result) => result.status === 'rejected');
      expect(failed?.reason).toBeInstanceOf(InvoiceConflictError);
      const committed =
        field === 'orderId'
          ? await repository.findByOrderId(first.orderId)
          : await repository.findByCheckoutId(first.checkoutId);
      expect([first.id, second.id]).toContain(committed?.id);
      expect((await repository.list({ page: 1, limit: 20 })).total).toBe(1n);
    },
  );

  it('does not misclassify an invoice primary-key collision as a checkout/order conflict', async () => {
    const original = invoice();
    await repository.insert(original);
    await expect(
      repository.insert(invoice({ id: original.id })),
    ).rejects.toBeInstanceOf(QueryFailedError);
    expect(await repository.findById(original.id)).toEqual(original);
  });

  it('keeps a uniqueness failure uncertain when rollback acknowledgement is lost', async () => {
    const original = invoice();
    await repository.insert(original);
    const runner = database.createQueryRunner();
    const rollback = runner.rollbackTransaction.bind(runner);
    jest.spyOn(database, 'createQueryRunner').mockReturnValueOnce(runner);
    jest
      .spyOn(runner, 'rollbackTransaction')
      .mockImplementationOnce(async () => {
        await rollback();
        throw new Error('lost rollback acknowledgement');
      });
    await expect(
      repository.insert(invoice({ orderId: original.orderId })),
    ).rejects.toBeInstanceOf(QueryFailedError);
    expect(await repository.findById(original.id)).toEqual(original);
  });

  it('reports success after confirmed commit even if connection release fails', async () => {
    const original = invoice();
    const runner = database.createQueryRunner();
    const release = runner.release.bind(runner);
    jest.spyOn(database, 'createQueryRunner').mockReturnValueOnce(runner);
    jest.spyOn(runner, 'release').mockImplementationOnce(async () => {
      await release();
      throw new Error('pool cleanup failed');
    });
    await expect(repository.insert(original)).resolves.toBeUndefined();
    expect(await repository.findById(original.id)).toEqual(original);
  });

  it.each([
    ['empty items', { items: [] }],
    ['zero total', { totalAmount: '0' }],
    ['unsafe total', { totalAmount: '9007199254740992' }],
    ['invalid method', { paymentMethod: 'CARD' as PaymentMethod }],
  ])('enforces the database CHECK for %s', async (_label, patch) => {
    const row = { ...InvoiceMapper.toOrm(invoice()), ...patch };
    await expect(
      database.getRepository(InvoiceOrmEntity).insert(row),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
    expect((await repository.list({ page: 1, limit: 20 })).total).toBe(0n);
  });

  it('enforces checkout_id NOT NULL in the database', async () => {
    await expect(
      database.query(
        `
      INSERT INTO ${table} (id, checkout_id, order_id, table_id, staff_id, items, total_amount, payment_method, paid_at)
      VALUES ($1, NULL, $2, $3, $4, $5::jsonb, 60000, 'CASH', now())
    `,
        [
          randomUUID(),
          randomUUID(),
          randomUUID(),
          randomUUID(),
          JSON.stringify(invoice().items),
        ],
      ),
    ).rejects.toMatchObject({ driverError: { code: '23502' } });
  });

  it('rejects inconsistent persisted snapshots instead of silently repairing the total', async () => {
    const row = InvoiceMapper.toOrm(invoice());
    row.totalAmount = '1';
    await database.getRepository(InvoiceOrmEntity).insert(row);
    await expect(repository.findById(row.id)).rejects.toThrow(
      'Stored invoice total',
    );
  });

  it('filters local-day boundaries, orders timestamp ties by id and paginates before mapping', async () => {
    const range = BillingDay.from('2026-12-01').toRange();
    const before = invoice({ paidAt: '2026-11-30T16:59:59.999Z' });
    const start = invoice({ paidAt: range.fromInclusive });
    const tieLow = invoice({
      id: '11111111-1111-4111-8111-111111111111',
      paidAt: '2026-12-01T12:00:00Z',
    });
    const tieHigh = invoice({
      id: '22222222-2222-4222-8222-222222222222',
      paidAt: tieLow.paidAt,
    });
    const next = invoice({ paidAt: range.toExclusive });
    for (const row of [before, start, tieLow, tieHigh, next])
      await repository.insert(row);
    const first = await repository.list({
      page: 1,
      limit: 2,
      dateRange: range,
    });
    expect(first.invoices.map((row) => row.id)).toEqual([
      tieHigh.id,
      tieLow.id,
    ]);
    expect(first.total).toBe(3n);
    const second = await repository.list({
      page: 2,
      limit: 2,
      dateRange: range,
    });
    expect(second.invoices.map((row) => row.id)).toEqual([start.id]);
    expect(second.total).toBe(3n);
    expect(
      await repository.list({ page: 2147483647, limit: 100, dateRange: range }),
    ).toEqual({ invoices: [], total: 3n });
  });

  it('keeps the page and count on the same snapshot while another transaction inserts', async () => {
    await repository.insert(invoice());
    const runner = database.createQueryRunner();
    const execute = runner.query.bind(runner);
    jest.spyOn(database, 'createQueryRunner').mockReturnValueOnce(runner);
    jest
      .spyOn(runner, 'query')
      .mockImplementation(async (...args: Parameters<typeof runner.query>) => {
        const result = await execute(...args);
        if (args[0].includes('COUNT(*)::text'))
          await repository.insert(invoice());
        return result;
      });
    const result = await repository.list({ page: 1, limit: 20 });
    expect(result.total).toBe(1n);
    expect(result.invoices).toHaveLength(1);
    // A later transaction sees the second committed invoice.
    expect((await repository.list({ page: 1, limit: 20 })).total).toBe(2n);
  });

  it('aggregates exact totals by payment method and excludes the next local day', async () => {
    const range = BillingDay.from('2026-12-01').toRange();
    await repository.insert(invoice({ paidAt: range.fromInclusive }));
    await repository.insert(
      invoice({
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        items: [{ productName: 'Bánh', unitPrice: 45000, quantity: 1 }],
      }),
    );
    await repository.insert(invoice({ paidAt: range.toExclusive }));
    expect(await repository.aggregateRevenue(range)).toEqual({
      totalRevenue: 105000n,
      invoiceCount: 2n,
      cashRevenue: 60000n,
      bankTransferRevenue: 45000n,
    });
  });

  it('keeps SUM exact past BIGINT range and reports application revenue overflow', async () => {
    // 1025 valid invoices push SUM beyond PostgreSQL's signed BIGINT range.
    // PostgreSQL SUM(bigint) returns numeric; no Number conversion is allowed.
    const rows = Array.from({ length: 1025 }, () =>
      InvoiceMapper.toOrm(
        invoice({
          items: [
            {
              productName: 'Exact amount',
              unitPrice: Number.MAX_SAFE_INTEGER,
              quantity: 1,
            },
          ],
        }),
      ),
    );
    await database.getRepository(InvoiceOrmEntity).insert(rows);
    const range = BillingDay.from('2026-12-01').toRange();
    const result = await repository.aggregateRevenue(range);
    expect(result.totalRevenue).toBe(1025n * BigInt(Number.MAX_SAFE_INTEGER));
    expect(result.cashRevenue).toBe(result.totalRevenue);
    expect(result.invoiceCount).toBe(1025n);
    await expect(
      new GetDailyRevenueUseCase(repository).execute('2026-12-01'),
    ).rejects.toMatchObject({ code: 'REVENUE_OVERFLOW' });
  });

  it('rolls back an inserted row if failure occurs before commit', async () => {
    const original = invoice();
    const runner = database.createQueryRunner();
    jest.spyOn(database, 'createQueryRunner').mockReturnValueOnce(runner);
    jest
      .spyOn(runner, 'commitTransaction')
      .mockRejectedValueOnce(new Error('failure before commit'));
    await expect(repository.insert(original)).rejects.toThrow(
      'failure before commit',
    );
    expect(await repository.findById(original.id)).toBeNull();
  });

  it('preserves an ambiguously committed invoice and replays without another payment or downstream calls', async () => {
    const f = billingFixture();
    const useCase = new CheckoutOrderUseCase(
      repository,
      f.orders,
      f.tables,
      f.runtime,
    );
    const runner = database.createQueryRunner();
    const commit = runner.commitTransaction.bind(runner);
    // Initial lookups use their normal connections; inject only at insert.
    const originalCreateRunner = database.createQueryRunner.bind(database);
    jest
      .spyOn(database, 'createQueryRunner')
      .mockImplementation(() => originalCreateRunner());
    jest
      .mocked(database.createQueryRunner)
      .mockImplementationOnce(() => originalCreateRunner())
      .mockImplementationOnce(() => originalCreateRunner())
      .mockImplementationOnce(() => runner);
    jest.spyOn(runner, 'commitTransaction').mockImplementationOnce(async () => {
      await commit();
      throw new Error('lost commit acknowledgement');
    });
    await expect(useCase.execute(input())).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
    });
    expect(
      await repository.findByCheckoutId(input().checkoutId),
    ).not.toBeNull();
    expect(f.orders.markPaid).not.toHaveBeenCalled();
    expect(f.tables.release).not.toHaveBeenCalled();
    jest.clearAllMocks();
    expect((await useCase.execute(input())).replayed).toBe(true);
    expect(f.orders.prepareCheckout).not.toHaveBeenCalled();
    expect(f.orders.markPaid).not.toHaveBeenCalled();
  });

  it('wires the real repository into application use cases when DATABASE_ENABLED=true', async () => {
    const saved = invoice();
    await repository.insert(saved);
    const original = { ...process.env };
    const runtime = new DataSource(database.options);
    await runtime.initialize();
    try {
      process.env.NODE_ENV = 'test';
      process.env.DATABASE_ENABLED = 'true';
      // The injected DataSource targets only this test schema, not this URL.
      process.env.DATABASE_URL =
        'postgresql://example.invalid/neondb?sslmode=verify-full';
      const module = await Test.createTestingModule({
        imports: [await AppModule.register()],
      })
        .overrideProvider(DataSource)
        .useValue(runtime)
        .compile();
      try {
        expect(await module.get(GetInvoiceUseCase).execute(saved.id)).toEqual(
          expect.objectContaining({ id: saved.id, totalAmount: 60000 }),
        );
        expect(
          (await module.get(ListInvoicesUseCase).execute({})).meta.total,
        ).toBe(1);
        expect(
          (await module.get(GetDailyRevenueUseCase).execute('2026-12-01'))
            .totalRevenue,
        ).toBe(60000);
      } finally {
        await module.close();
      }
    } finally {
      process.env = original;
      if (runtime.isInitialized) await runtime.destroy();
    }
  });

  it('reverts and reapplies the migration cleanly in the isolated schema', async () => {
    await database.undoLastMigration();
    const result: { exists: boolean }[] = await database.query(
      'SELECT to_regclass($1) IS NOT NULL AS exists',
      [`${schema}.invoices`],
    );
    expect(result[0].exists).toBe(false);
    expect(await database.runMigrations()).toHaveLength(1);
  });
});
