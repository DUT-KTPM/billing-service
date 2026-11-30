import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApplication } from '../../src/create-application';
import { AuthenticateUser } from '../../src/application/authorization/authenticate-user';
import { AuthorizeUser } from '../../src/application/authorization/authorize-user';
import { CheckoutOrderUseCase } from '../../src/application/use-cases/checkout-order.use-case';
import { PreviewOrderUseCase } from '../../src/application/use-cases/preview-order.use-case';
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
});
