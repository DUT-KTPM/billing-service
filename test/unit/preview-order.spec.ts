import type { OrderSnapshot } from '../../src/application/ports/order.gateway';
import { PreviewOrderUseCase } from '../../src/application/use-cases/preview-order.use-case';

const snapshot = (): OrderSnapshot => ({
  id: '11111111-1111-4111-8111-111111111111',
  status: 'OPEN',
  version: 1,
  isCheckingOut: false,
  items: [{ productName: 'Coffee', unitPrice: 30000, quantity: 2 }],
});

const preview = (order: OrderSnapshot | null) =>
  new PreviewOrderUseCase({ getOrder: async () => order }).execute('order-id');

describe('PreviewOrderUseCase', () => {
  it('calculates recorded prices without mutating the snapshot', async () => {
    const order = snapshot();
    order.items.push({ productName: 'Cake', unitPrice: 25000, quantity: 1 });
    const original = structuredClone(order);
    const result = await preview(order);
    expect(result.totalAmount).toBe(85000);
    expect(result.items.map((item) => item.subtotal)).toEqual([60000, 25000]);
    expect(order).toEqual(original);
  });

  it('rejects missing orders', async () => {
    await expect(preview(null)).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
    });
  });

  it.each([
    ['PAID', 'ORDER_ALREADY_PAID'],
    ['CANCELLED', 'ORDER_ALREADY_CANCELLED'],
  ] as const)('rejects %s orders', async (status, code) => {
    await expect(preview({ ...snapshot(), status })).rejects.toMatchObject({
      code,
    });
  });

  it('rejects checkout locks', async () => {
    await expect(
      preview({ ...snapshot(), isCheckingOut: true }),
    ).rejects.toMatchObject({
      code: 'CHECKOUT_IN_PROGRESS',
    });
  });

  it('rejects empty orders', async () => {
    await expect(preview({ ...snapshot(), items: [] })).rejects.toMatchObject({
      code: 'ORDER_IS_EMPTY',
    });
  });

  it.each([0, -1, 1.5, 2147483648])(
    'rejects invalid quantity %s',
    async (quantity) => {
      const order = snapshot();
      order.items[0].quantity = quantity;
      await expect(preview(order)).rejects.toThrow('Invalid quantity');
    },
  );

  it('accepts the maximum permitted quantity', async () => {
    const order = snapshot();
    order.items[0] = {
      productName: 'Coffee',
      unitPrice: 1,
      quantity: 2147483647,
    };
    expect((await preview(order)).totalAmount).toBe(2147483647);
  });

  it('rejects a total beyond the safe JSON integer range', async () => {
    const order = snapshot();
    order.items[0].unitPrice = Number.MAX_SAFE_INTEGER;
    await expect(preview(order)).rejects.toThrow(
      'Money exceeds supported range',
    );
  });
});
