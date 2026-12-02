import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { HttpCheckoutOrderGateway } from '../../src/infrastructure/gateways/http-checkout-order.gateway';
import { HttpOrderGateway } from '../../src/infrastructure/gateways/http-order.gateway';
import { HttpTableGateway } from '../../src/infrastructure/gateways/http-table.gateway';
import { HttpUserGateway } from '../../src/infrastructure/gateways/http-user.gateway';
import { InternalHttpClient } from '../../src/infrastructure/gateways/internal-http.client';
import { ids } from '../support/billing-fixture';

describe('Billing internal HTTP gateways', () => {
  let server: Server;
  let origin: string;
  let status: number;
  let body: string;
  let stall: boolean;
  let requests: {
    method?: string;
    url?: string;
    headers: IncomingMessage['headers'];
    body: string;
  }[];
  const prepared = {
    orderId: ids.order,
    tableId: ids.table,
    checkoutId: ids.checkout,
    status: 'OPEN',
    version: 3,
    totalAmount: 60000,
    items: [{ productName: 'Coffee', unitPrice: 30000, quantity: 2 }],
  };
  const reply = (code: number, value: unknown) => {
    status = code;
    body = JSON.stringify(value);
  };

  beforeAll(async () => {
    server = createServer((request, response) => {
      let raw = '';
      request.setEncoding('utf8');
      request.on('data', (chunk: string) => {
        raw += chunk;
      });
      request.on('end', () => {
        requests.push({
          method: request.method,
          url: request.url,
          headers: request.headers,
          body: raw,
        });
        if (!stall)
          response
            .writeHead(status, {
              'Content-Type': 'application/json',
              Location: '/unexpected',
            })
            .end(body);
      });
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    server?.closeAllConnections();
    await new Promise<void>((resolve) =>
      server ? server.close(() => resolve()) : resolve(),
    );
  });
  beforeEach(() => {
    requests = [];
    stall = false;
    reply(500, { error: { code: 'INTERNAL_SERVER_ERROR' } });
  });
  const client = (timeout?: number) =>
    new InternalHttpClient(origin, 'test-token', timeout);

  it('uses caller headers and returns current User role and status', async () => {
    const data = { id: ids.staff, role: 'STAFF', status: 'LOCKED' };
    reply(200, { data });
    await expect(
      new HttpUserGateway(client()).getAuthStatus(ids.staff),
    ).resolves.toEqual(data);
    expect(requests).toEqual([
      expect.objectContaining({
        method: 'GET',
        url: `/internal/users/${ids.staff}/auth-status`,
        body: '',
        headers: expect.objectContaining({
          'x-service-name': 'billing',
          'x-service-token': 'test-token',
        }),
      }),
    ]);
  });

  it('distinguishes a missing user from upstream auth errors and wrong identities', async () => {
    const users = new HttpUserGateway(client());
    reply(404, { error: { code: 'USER_NOT_FOUND' } });
    await expect(users.getAuthStatus(ids.staff)).resolves.toBeNull();
    reply(401, { error: { code: 'UNAUTHORIZED' } });
    await expect(users.getAuthStatus(ids.staff)).rejects.toThrow(
      'Dependency unavailable',
    );
    reply(200, { data: { id: ids.order, role: 'STAFF', status: 'ACTIVE' } });
    await expect(users.getAuthStatus(ids.staff)).rejects.toThrow(
      'Dependency unavailable',
    );
  });

  it('reads an Order for preview and retains empty items for the use case to reject', async () => {
    const orders = new HttpOrderGateway(client());
    const data = {
      id: ids.order,
      status: 'OPEN',
      version: 1,
      isCheckingOut: false,
      items: [],
    };
    reply(200, { data });
    await expect(orders.getOrder(ids.order)).resolves.toEqual(data);
    expect(requests[0]).toMatchObject({
      method: 'GET',
      url: `/internal/orders/${ids.order}`,
    });
    reply(404, { error: { code: 'ORDER_NOT_FOUND' } });
    await expect(orders.getOrder(ids.order)).resolves.toBeNull();
  });

  it('sends all checkout commands using the documented paths and bodies', async () => {
    const orders = new HttpCheckoutOrderGateway(client());
    reply(200, { data: prepared });
    await expect(
      orders.prepareCheckout(ids.order, ids.checkout, 2),
    ).resolves.toEqual(prepared);
    reply(200, {
      data: {
        orderId: ids.order,
        status: 'PAID',
        version: 4,
        closedAt: '2026-12-02T00:00:00Z',
      },
    });
    await orders.markPaid(ids.order, ids.checkout);
    reply(200, {
      data: {
        orderId: ids.order,
        aborted: false,
        version: 4,
        isCheckingOut: false,
      },
    });
    await orders.abortCheckout(ids.order, ids.checkout);
    expect(
      requests.map(({ method, url, body }) => ({
        method,
        url,
        body: JSON.parse(body) as unknown,
      })),
    ).toEqual([
      {
        method: 'POST',
        url: `/internal/orders/${ids.order}/prepare-checkout`,
        body: { checkoutId: ids.checkout, expectedVersion: 2 },
      },
      {
        method: 'POST',
        url: `/internal/orders/${ids.order}/mark-paid`,
        body: { checkoutId: ids.checkout },
      },
      {
        method: 'POST',
        url: `/internal/orders/${ids.order}/abort-checkout`,
        body: { checkoutId: ids.checkout },
      },
    ]);
    expect(requests[0].headers['content-type']).toBe('application/json');
  });

  it.each([
    [404, 'ORDER_NOT_FOUND'],
    [409, 'VERSION_CONFLICT'],
    [409, 'CHECKOUT_IN_PROGRESS'],
    [409, 'ORDER_ALREADY_PAID'],
    [409, 'ORDER_ALREADY_CANCELLED'],
    [422, 'ORDER_IS_EMPTY'],
  ])(
    'maps prepare status %s and code %s to the public error contract',
    async (code, errorCode) => {
      reply(code, { error: { code: errorCode } });
      await expect(
        new HttpCheckoutOrderGateway(client()).prepareCheckout(
          ids.order,
          ids.checkout,
          2,
        ),
      ).rejects.toMatchObject({ code: errorCode });
    },
  );

  it('rejects malformed prepare data and provider errors outside the public contract', async () => {
    const orders = new HttpCheckoutOrderGateway(client());
    reply(200, { data: { ...prepared, checkoutId: ids.table } });
    await expect(
      orders.prepareCheckout(ids.order, ids.checkout, 2),
    ).rejects.toThrow('Dependency unavailable');
    reply(409, { error: { code: 'INVALID_CHECKOUT_ID' } });
    await expect(
      orders.prepareCheckout(ids.order, ids.checkout, 2),
    ).rejects.toThrow('Dependency unavailable');
    reply(200, { data: { orderId: ids.order, status: 'OPEN', version: 1 } });
    await expect(orders.markPaid(ids.order, ids.checkout)).rejects.toThrow(
      'Dependency unavailable',
    );
  });

  it('preserves a valid release=false and rejects an inconsistent owner response', async () => {
    const tables = new HttpTableGateway(client());
    reply(200, {
      data: { released: true, status: 'AVAILABLE', currentOrderId: null },
    });
    await expect(tables.release(ids.table, ids.order)).resolves.toBe(true);
    reply(200, {
      data: {
        released: false,
        status: 'OCCUPIED',
        currentOrderId: ids.checkout,
      },
    });
    await expect(tables.release(ids.table, ids.order)).resolves.toBe(false);
    reply(200, {
      data: { released: false, status: 'OCCUPIED', currentOrderId: ids.order },
    });
    await expect(tables.release(ids.table, ids.order)).rejects.toThrow(
      'Dependency unavailable',
    );
    expect(requests[0]).toMatchObject({
      method: 'POST',
      url: `/internal/tables/${ids.table}/release`,
      body: JSON.stringify({ orderId: ids.order }),
    });
  });

  it('fails closed on invalid JSON, redirect or missing credentials', async () => {
    const users = new HttpUserGateway(client());
    status = 200;
    body = '<not-json>';
    await expect(users.getAuthStatus(ids.staff)).rejects.toThrow(
      'Dependency unavailable',
    );
    reply(302, {});
    await expect(users.getAuthStatus(ids.staff)).rejects.toThrow(
      'Dependency unavailable',
    );
    expect(requests).toHaveLength(2);
    await expect(
      new HttpUserGateway(new InternalHttpClient(origin, '')).getAuthStatus(
        ids.staff,
      ),
    ).rejects.toThrow('Dependency unavailable');
    expect(requests).toHaveLength(2);
  });

  it('times out a mutation without retrying or issuing compensation', async () => {
    stall = true;
    await expect(
      new HttpCheckoutOrderGateway(client(150)).prepareCheckout(
        ids.order,
        ids.checkout,
        2,
      ),
    ).rejects.toThrow('Dependency unavailable');
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toContain('/prepare-checkout');
  });
});
