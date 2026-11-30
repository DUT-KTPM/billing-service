import { Invoice } from '../../src/domain/entities/invoice';
import { PaymentMethod } from '../../src/domain/enums/payment-method';
import { InvoiceItemSnapshot } from '../../src/domain/value-objects/invoice-item-snapshot';
import { ids } from '../support/billing-fixture';

const data = () => ({
  id: ids.invoice,
  orderId: ids.order,
  checkoutId: ids.checkout,
  staffId: ids.staff,
  tableId: ids.table,
  paymentMethod: PaymentMethod.CASH,
  paidAt: '2026-11-30T07:00:00Z',
  items: [{ productName: 'Coffee', unitPrice: 30000, quantity: 2 }],
});
describe('Invoice', () => {
  it('keeps immutable, detached snapshots and a calculated total', () => {
    const source = data();
    const invoice = new Invoice(source);
    source.items[0].unitPrice = 1;
    source.items.push({ productName: 'Cake', unitPrice: 10, quantity: 1 });
    expect(invoice.totalAmount).toBe(60000);
    expect(invoice.items).toHaveLength(1);
    expect(invoice.items[0].unitPrice).toBe(30000);
    expect(Object.isFrozen(invoice)).toBe(true);
    expect(Object.isFrozen(invoice.items)).toBe(true);
    expect(Object.isFrozen(invoice.items[0])).toBe(true);
  });
  it('preserves separate lines when recorded prices differ', () => {
    const source = data();
    source.items.push({ productName: 'Coffee', unitPrice: 35000, quantity: 1 });
    const invoice = new Invoice(source);
    expect(invoice.items).toHaveLength(2);
    expect(invoice.totalAmount).toBe(95000);
  });
  it('rejects empty invoices and unsupported payment methods', () => {
    expect(() => new Invoice({ ...data(), items: [] })).toThrow();
    expect(
      () => new Invoice({ ...data(), paymentMethod: 'CARD' as PaymentMethod }),
    ).toThrow();
  });
  it.each([0, -1, 1.5, Number.NaN])(
    'rejects invalid unit price %s',
    (unitPrice) => {
      expect(
        () =>
          new InvoiceItemSnapshot({
            productName: 'Coffee',
            unitPrice,
            quantity: 1,
          }),
      ).toThrow();
    },
  );
  it('rejects overflow across lines', () => {
    expect(
      () =>
        new Invoice({
          ...data(),
          items: [
            {
              productName: 'A',
              unitPrice: Number.MAX_SAFE_INTEGER,
              quantity: 1,
            },
            { productName: 'B', unitPrice: 1, quantity: 1 },
          ],
        }),
    ).toThrow('Money exceeds supported range');
  });
});
