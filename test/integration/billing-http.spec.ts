import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApplication } from '../../src/create-application';
import { AuthenticateUser } from '../../src/application/authorization/authenticate-user';
import { AuthorizeUser } from '../../src/application/authorization/authorize-user';
import { CheckoutOrderUseCase } from '../../src/application/use-cases/checkout-order.use-case';
import { PreviewOrderUseCase } from '../../src/application/use-cases/preview-order.use-case';
import { GetInvoiceUseCase } from '../../src/application/use-cases/get-invoice.use-case';
import { ListInvoicesUseCase } from '../../src/application/use-cases/list-invoices.use-case';
import { GetDailyRevenueUseCase } from '../../src/application/use-cases/get-daily-revenue.use-case';
import type { ListInvoicesInput } from '../../src/application/dto/invoice-queries';
import type { UserAccount } from '../../src/application/ports/user.gateway';
import { Rs256TokenVerifier } from '../../src/infrastructure/auth/rs256-token-verifier';
import { billingFixture, ids, input } from '../support/billing-fixture';
import { jwtFixture } from '../support/jwt-fixture';

describe('Billing authenticated HTTP flow (isolated adapters)', () => {
  let app: INestApplication;
  let f: ReturnType<typeof billingFixture>;
  let account: UserAccount | null;
  let accountUnavailable = false;
  const keys = jwtFixture();
  const original = { ...process.env };
  const path = `/api/billing/orders/${ids.order}`;
  const body = () => ({
    paymentMethod: 'CASH',
    expectedOrderVersion: 1,
    expectedTotal: 60000,
  });

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_ENABLED = 'false';
    const module = await Test.createTestingModule({
      imports: [await AppModule.register()],
    })
      .overrideProvider(AuthenticateUser)
      .useValue(new AuthenticateUser(new Rs256TokenVerifier(keys.publicKey)))
      .overrideProvider(AuthorizeUser)
      .useValue(
        new AuthorizeUser({
          getAuthStatus: async () => {
            if (accountUnavailable) throw new Error('private upstream error');
            return account;
          },
        }),
      )
      .overrideProvider(CheckoutOrderUseCase)
      .useFactory({
        factory: () => ({
          execute: (value: ReturnType<typeof input>) =>
            f.useCase.execute(value),
        }),
      })
      .overrideProvider(ListInvoicesUseCase)
      .useValue({
        execute: (query: ListInvoicesInput) =>
          new ListInvoicesUseCase(f.repository).execute(query),
      })
      .overrideProvider(GetInvoiceUseCase)
      .useValue({
        execute: (id: string) =>
          new GetInvoiceUseCase(f.repository).execute(id),
      })
      .overrideProvider(GetDailyRevenueUseCase)
      .useValue({
        execute: (date: string) =>
          new GetDailyRevenueUseCase(f.repository).execute(date),
      })
      .overrideProvider(PreviewOrderUseCase)
      .useValue(
        new PreviewOrderUseCase({
          getOrder: async () => ({
            id: ids.order,
            status: 'OPEN',
            version: 1,
            isCheckingOut: false,
            items: [{ productName: 'Coffee', unitPrice: 30000, quantity: 2 }],
          }),
        }),
      )
      .compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
  });
  beforeEach(() => {
    f = billingFixture();
    account = { id: ids.staff, role: 'STAFF', status: 'ACTIVE' };
    accountUnavailable = false;
  });
  afterAll(async () => {
    await app?.close();
    process.env = original;
  });

  const checkout = (payload = body()) =>
    request(app.getHttpServer())
      .post(`${path}/checkout`)
      .set('Authorization', `Bearer ${keys.token()}`)
      .set('Idempotency-Key', ids.checkout)
      .send(payload);

  it('rejects anonymous callers before invoking billing', async () => {
    const response = await request(app.getHttpServer())
      .post(`${path}/checkout`)
      .send(body())
      .expect(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(f.repository.insert).not.toHaveBeenCalled();
  });
  it('creates with 201 and replays with 200, deriving staffId from the verified subject', async () => {
    const first = await checkout().expect(201);
    expect(first.body.data.staffId).toBe(ids.staff);
    const replay = await checkout({
      ...body(),
      expectedOrderVersion: 99,
    }).expect(200);
    expect(replay.body).toEqual(first.body);
    expect(f.repository.insert).toHaveBeenCalledTimes(1);
  });
  it('protects preview and returns its calculated result', async () => {
    await request(app.getHttpServer()).get(`${path}/preview`).expect(401);
    const response = await request(app.getHttpServer())
      .get(`${path}/preview`)
      .set('Authorization', `Bearer ${keys.token()}`)
      .expect(200);
    expect(response.body.data.totalAmount).toBe(60000);
  });
  it.each([
    ['MANAGER', 'ACTIVE', 'FORBIDDEN'],
    ['STAFF', 'LOCKED', 'ACCOUNT_LOCKED'],
  ] as const)(
    'rejects current %s/%s despite a valid token',
    async (role, status, code) => {
      account = { id: ids.staff, role, status };
      const response = await checkout().expect(403);
      expect(response.body.error.code).toBe(code);
      expect(f.orders.prepareCheckout).not.toHaveBeenCalled();
    },
  );
  it('fails closed on an unavailable current-account lookup', async () => {
    accountUnavailable = true;
    const response = await checkout().expect(503);
    expect(response.body.error.code).toBe('DEPENDENCY_UNAVAILABLE');
    expect(JSON.stringify(response.body)).not.toContain('private');
  });
  it('does not trust role headers or a role claim over the current account', async () => {
    account = { id: ids.staff, role: 'MANAGER', status: 'ACTIVE' };
    await request(app.getHttpServer())
      .get(`${path}/preview`)
      .set('Authorization', `Bearer ${keys.token({ role: 'STAFF' })}`)
      .set('X-Role', 'STAFF')
      .expect(403);
  });
  it('rejects staffId injection, unknown fields and invalid payment values', async () => {
    for (const extra of [
      { staffId: ids.table },
      { unknown: true },
      { paymentMethod: 'CARD' },
      { expectedTotal: '60000' },
      { expectedOrderVersion: 0 },
    ]) {
      await checkout({ ...body(), ...extra } as ReturnType<typeof body>).expect(
        400,
      );
    }
    expect(f.repository.insert).not.toHaveBeenCalled();
  });
  it('requires UUID path and Idempotency-Key', async () => {
    await request(app.getHttpServer())
      .post(`${path}/checkout`)
      .set('Authorization', `Bearer ${keys.token()}`)
      .send(body())
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/billing/orders/invalid/checkout')
      .set('Authorization', `Bearer ${keys.token()}`)
      .set('Idempotency-Key', ids.checkout)
      .send(body())
      .expect(400);
  });
  it('returns committed payment identity in a downstream failure response', async () => {
    jest.mocked(f.tables.release).mockRejectedValue(new Error('secret'));
    const response = await checkout().expect(503);
    expect(response.body.error.details).toEqual({
      paymentRecorded: true,
      invoiceId: ids.invoice,
      orderId: ids.order,
      checkoutId: ids.checkout,
      manualReconciliationRequired: true,
    });
    await checkout().expect(200);
    expect(f.repository.insert).toHaveBeenCalledTimes(1);
    expect(f.tables.release).toHaveBeenCalledTimes(1);
  });

  const managerGet = (url: string) =>
    request(app.getHttpServer())
      .get(url)
      .set('Authorization', `Bearer ${keys.token()}`);
  const readPaths = [
    '/api/billing/invoices',
    `/api/billing/invoices/${ids.invoice}`,
    '/api/billing/revenue/daily?date=2026-11-30',
  ];

  it.each(readPaths)(
    'enforces authentication and exact MANAGER rights for %s',
    async (url) => {
      await request(app.getHttpServer()).get(url).expect(401);
      await managerGet(url).expect(403);
      account = { id: ids.staff, role: 'MANAGER', status: 'LOCKED' };
      const locked = await managerGet(url).expect(403);
      expect(locked.body.error.code).toBe('ACCOUNT_LOCKED');
      account = { id: ids.staff, role: 'MANAGER', status: 'ACTIVE' };
      accountUnavailable = true;
      await managerGet(url).expect(503);
    },
  );

  it('lists invoices with defaults, validates pagination and returns the detail snapshot', async () => {
    const created = await checkout().expect(201);
    account = { id: ids.staff, role: 'MANAGER', status: 'ACTIVE' };
    jest
      .mocked(f.repository.list)
      .mockResolvedValue({ invoices: f.saved, total: 1n });
    const list = await managerGet('/api/billing/invoices').expect(200);
    expect(list.body).toEqual({
      data: [created.body.data],
      meta: { page: 1, limit: 20, total: 1 },
    });
    const detail = await managerGet(
      `/api/billing/invoices/${ids.invoice.toUpperCase()}`,
    ).expect(200);
    expect(detail.body).toEqual(created.body);
    await managerGet(
      '/api/billing/invoices?date=2026-11-30&page=2&limit=100',
    ).expect(200);
    expect(f.repository.list).toHaveBeenLastCalledWith({
      page: 2,
      limit: 100,
      dateRange: {
        fromInclusive: '2026-11-29T17:00:00.000Z',
        toExclusive: '2026-11-30T17:00:00.000Z',
      },
    });
    for (const query of [
      'page=0',
      'page=',
      'page=1.5',
      'page=1e2',
      'page=0x10',
      'page=2147483648',
      'page=1&page=2',
      'limit=101',
      'limit=-1',
      'date=2026-02-30',
      'date=2026-2-01',
      'unknown=1',
    ]) {
      const response = await managerGet(
        `/api/billing/invoices?${query}`,
      ).expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('returns a specific 404 only for a missing invoice and redacts dependency errors', async () => {
    account = { id: ids.staff, role: 'MANAGER', status: 'ACTIVE' };
    const missing = await managerGet(
      `/api/billing/invoices/${ids.invoice}`,
    ).expect(404);
    expect(missing.body.error.code).toBe('INVOICE_NOT_FOUND');
    await managerGet('/api/billing/invoices/not-a-uuid').expect(400);
    jest
      .mocked(f.repository.findById)
      .mockRejectedValue(new Error('private SQL'));
    jest.mocked(f.repository.list).mockRejectedValue(new Error('private SQL'));
    jest
      .mocked(f.repository.aggregateRevenue)
      .mockRejectedValue(new Error('private SQL'));
    for (const url of readPaths) {
      const response = await managerGet(url).expect(503);
      expect(response.body.error).toEqual({
        code: 'DEPENDENCY_UNAVAILABLE',
        message: 'DEPENDENCY_UNAVAILABLE',
        details: null,
      });
    }
  });

  it('returns zero revenue for an empty day and rejects missing/invalid calendar dates', async () => {
    account = { id: ids.staff, role: 'MANAGER', status: 'ACTIVE' };
    const response = await managerGet(
      '/api/billing/revenue/daily?date=2026-11-30',
    ).expect(200);
    expect(response.body.data).toEqual({
      date: '2026-11-30',
      timezone: 'Asia/Ho_Chi_Minh',
      totalRevenue: 0,
      invoiceCount: 0,
      cashRevenue: 0,
      bankTransferRevenue: 0,
    });
    for (const query of [
      '',
      '?date=',
      '?date=2026-02-29',
      '?date=2026-12-01T00:00:00Z',
      '?date=2026-11-30&extra=1',
      '?date=2026-11-30&date=2026-12-01',
    ])
      await managerGet(`/api/billing/revenue/daily${query}`).expect(400);
  });

  it('preserves REVENUE_OVERFLOW as a safe HTTP 500 code', async () => {
    account = { id: ids.staff, role: 'MANAGER', status: 'ACTIVE' };
    jest.mocked(f.repository.aggregateRevenue).mockResolvedValue({
      totalRevenue: 9007199254740992n,
      invoiceCount: 1n,
      cashRevenue: 9007199254740992n,
      bankTransferRevenue: 0n,
    });
    const response = await managerGet(
      '/api/billing/revenue/daily?date=2026-11-30',
    ).expect(500);
    expect(response.body).toEqual({
      error: {
        code: 'REVENUE_OVERFLOW',
        message: 'REVENUE_OVERFLOW',
        details: null,
      },
    });
  });
});
