import { GetInvoiceUseCase } from '../../src/application/use-cases/get-invoice.use-case';
import { ListInvoicesUseCase } from '../../src/application/use-cases/list-invoices.use-case';
import { GetDailyRevenueUseCase } from '../../src/application/use-cases/get-daily-revenue.use-case';
import { BillingDay } from '../../src/domain/value-objects/billing-day';
import { billingFixture, ids, input } from '../support/billing-fixture';

describe('Invoice read use cases', () => {
  it('returns a saved invoice even when mark-paid failed', async () => {
    const f = billingFixture();
    jest.mocked(f.orders.markPaid).mockRejectedValue(new Error('offline'));
    await expect(f.useCase.execute(input())).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
    });
    const invoice = await new GetInvoiceUseCase(f.repository).execute(
      ids.invoice,
    );
    expect(invoice).toMatchObject({ id: ids.invoice, totalAmount: 60000 });
    invoice.items[0].productName = 'changed response';
    expect(f.saved[0].items[0].productName).toBe('Coffee');
  });

  it('distinguishes not found from a repository failure', async () => {
    const f = billingFixture();
    const useCase = new GetInvoiceUseCase(f.repository);
    await expect(useCase.execute(ids.invoice)).rejects.toMatchObject({
      code: 'INVOICE_NOT_FOUND',
    });
    jest
      .mocked(f.repository.findById)
      .mockRejectedValue(new Error('private DB error'));
    await expect(useCase.execute(ids.invoice)).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
    });
  });

  it('uses defaults, preserves an exact count and allows an empty page', async () => {
    const f = billingFixture();
    const useCase = new ListInvoicesUseCase(f.repository);
    expect(await useCase.execute({})).toEqual({
      data: [],
      meta: { page: 1, limit: 20, total: 0 },
    });
    expect(f.repository.list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      dateRange: undefined,
    });
    jest.mocked(f.repository.list).mockResolvedValue({
      invoices: [],
      total: BigInt(Number.MAX_SAFE_INTEGER),
    });
    expect(
      (await useCase.execute({ page: 2147483647, limit: 100 })).meta.total,
    ).toBe(Number.MAX_SAFE_INTEGER);
    jest.mocked(f.repository.list).mockResolvedValue({
      invoices: [],
      total: BigInt(Number.MAX_SAFE_INTEGER) + 1n,
    });
    await expect(useCase.execute({})).rejects.toThrow(
      'Invoice count exceeds supported range',
    );
  });

  it.each([
    { page: 0 },
    { page: 2147483648 },
    { page: 1.5 },
    { limit: 0 },
    { limit: 101 },
    { date: '2026-02-30' },
  ])(
    'rejects invalid list input %j before querying persistence',
    async (query) => {
      const f = billingFixture();
      await expect(
        new ListInvoicesUseCase(f.repository).execute(query),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
      expect(f.repository.list).not.toHaveBeenCalled();
    },
  );

  it('sends the same local day range to invoice filtering and revenue aggregation', async () => {
    const f = billingFixture();
    await new ListInvoicesUseCase(f.repository).execute({ date: '2026-12-01' });
    const revenue = await new GetDailyRevenueUseCase(f.repository).execute(
      '2026-12-01',
    );
    const range = {
      fromInclusive: '2026-11-30T17:00:00.000Z',
      toExclusive: '2026-12-01T17:00:00.000Z',
    };
    expect(f.repository.list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      dateRange: range,
    });
    expect(f.repository.aggregateRevenue).toHaveBeenCalledWith(range);
    expect(revenue).toEqual({
      date: '2026-12-01',
      timezone: 'Asia/Ho_Chi_Minh',
      totalRevenue: 0,
      invoiceCount: 0,
      cashRevenue: 0,
      bankTransferRevenue: 0,
    });
  });

  it('preserves exact aggregates up to MAX_SAFE_INTEGER', async () => {
    const f = billingFixture();
    const max = BigInt(Number.MAX_SAFE_INTEGER);
    jest.mocked(f.repository.aggregateRevenue).mockResolvedValue({
      totalRevenue: max,
      invoiceCount: 2n,
      cashRevenue: max - 1n,
      bankTransferRevenue: 1n,
    });
    expect(
      await new GetDailyRevenueUseCase(f.repository).execute('2026-12-01'),
    ).toMatchObject({
      totalRevenue: Number.MAX_SAFE_INTEGER,
      cashRevenue: Number.MAX_SAFE_INTEGER - 1,
      bankTransferRevenue: 1,
      invoiceCount: 2,
    });
  });

  it.each([
    'totalRevenue',
    'invoiceCount',
    'cashRevenue',
    'bankTransferRevenue',
  ] as const)('rejects overflow in %s without rounding', async (field) => {
    const f = billingFixture();
    jest.mocked(f.repository.aggregateRevenue).mockResolvedValue({
      totalRevenue: 0n,
      invoiceCount: 0n,
      cashRevenue: 0n,
      bankTransferRevenue: 0n,
      [field]: 9007199254740992n,
    });
    await expect(
      new GetDailyRevenueUseCase(f.repository).execute('2026-12-01'),
    ).rejects.toMatchObject({ code: 'REVENUE_OVERFLOW' });
  });

  it('maps list and aggregate dependency failures to 503 application errors', async () => {
    const f = billingFixture();
    jest
      .mocked(f.repository.list)
      .mockRejectedValue(new Error('private database details'));
    jest
      .mocked(f.repository.aggregateRevenue)
      .mockRejectedValue(new Error('private database details'));
    await expect(
      new ListInvoicesUseCase(f.repository).execute({}),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    await expect(
      new GetDailyRevenueUseCase(f.repository).execute('2026-12-01'),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
  });
});

describe('BillingDay', () => {
  it.each([
    '2026-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-01',
    '2026-1-01',
    '0000-01-01',
    '2026-12-01T00:00:00Z',
    '',
  ])('rejects invalid date %s', (date) => {
    expect(() => BillingDay.from(date)).toThrow('Invalid billing date');
  });

  it.each([
    ['2024-02-29', '2024-02-28T17:00:00.000Z', '2024-02-29T17:00:00.000Z'],
    ['2026-12-31', '2026-12-30T17:00:00.000Z', '2026-12-31T17:00:00.000Z'],
    ['1970-01-01', '1969-12-31T16:00:00.000Z', '1970-01-01T16:00:00.000Z'],
  ])(
    'resolves IANA local boundaries for %s',
    (date, fromInclusive, toExclusive) => {
      expect(BillingDay.from(date).toRange()).toEqual({
        fromInclusive,
        toExclusive,
      });
    },
  );
});
