import { Invoice } from '../../src/domain/entities/invoice';
import { PaymentMethod } from '../../src/domain/enums/payment-method';
import { InvoiceMapper } from '../../src/infrastructure/persistence/mappers/invoice.mapper';
import { ids } from '../support/billing-fixture';

function invoice(): Invoice {
  return new Invoice({
    id: ids.invoice,
    checkoutId: ids.checkout,
    orderId: ids.order,
    tableId: ids.table,
    staffId: ids.staff,
    paymentMethod: PaymentMethod.CASH,
    paidAt: '2026-12-01T00:00:00+07:00',
    items: [{ productName: 'Cà phê', unitPrice: 30000, quantity: 2 }],
  });
}

describe('InvoiceMapper', () => {
  it('preserves identities, recorded time, historical items and exact total', () => {
    const original = invoice();
    const row = InvoiceMapper.toOrm(original);
    expect(row.totalAmount).toBe('60000');
    expect(row.paidAt.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(InvoiceMapper.toDomain(row)).toEqual(original);
    row.items[0].productName = 'Changed outside domain';
    expect(original.items[0].productName).toBe('Cà phê');
  });

  it('rehydrates into immutable snapshots with no reference to mutable JSONB', () => {
    const row = InvoiceMapper.toOrm(invoice());
    const restored = InvoiceMapper.toDomain(row);
    row.items[0].quantity = 5;
    expect(restored.items[0].quantity).toBe(2);
    expect(Object.isFrozen(restored)).toBe(true);
    expect(Object.isFrozen(restored.items[0])).toBe(true);
  });

  it.each(['1', '60000.1', '6e4', '9007199254740992'])(
    'rejects a corrupt stored total %s instead of rounding or repairing it',
    (total) => {
      const row = InvoiceMapper.toOrm(invoice());
      row.totalAmount = total;
      expect(() => InvoiceMapper.toDomain(row)).toThrow('Stored invoice total');
    },
  );
});
