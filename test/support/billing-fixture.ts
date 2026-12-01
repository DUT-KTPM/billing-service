import { Invoice } from '../../src/domain/entities/invoice';
import { PaymentMethod } from '../../src/domain/enums/payment-method';
import {
  InvoiceConflictError,
  type IInvoiceRepository,
} from '../../src/domain/repositories/invoice.repository.interface';
import type { CheckoutOrderInput } from '../../src/application/dto/checkout-order.input';
import type {
  CheckoutOrderGateway,
  PreparedOrder,
} from '../../src/application/ports/checkout-order.gateway';
import type { TableGateway } from '../../src/application/ports/table.gateway';
import { CheckoutOrderUseCase } from '../../src/application/use-cases/checkout-order.use-case';

export const ids = {
  order: '11111111-1111-4111-8111-111111111111',
  checkout: '22222222-2222-4222-8222-222222222222',
  staff: '33333333-3333-4333-8333-333333333333',
  table: '44444444-4444-4444-8444-444444444444',
  invoice: '55555555-5555-4555-8555-555555555555',
};
export const input = (): CheckoutOrderInput => ({
  orderId: ids.order,
  checkoutId: ids.checkout,
  staffId: ids.staff,
  paymentMethod: PaymentMethod.CASH,
  expectedOrderVersion: 1,
  expectedTotal: 60000,
});
export function billingFixture() {
  const saved: Invoice[] = [];
  const repository: IInvoiceRepository = {
    findById: jest.fn(
      async (id: string) => saved.find((i) => i.id === id) ?? null,
    ),
    list: jest.fn(async () => ({ invoices: [], total: 0n })),
    aggregateRevenue: jest.fn(async () => ({
      totalRevenue: 0n,
      invoiceCount: 0n,
      cashRevenue: 0n,
      bankTransferRevenue: 0n,
    })),
    findByCheckoutId: jest.fn(
      async (key: string) => saved.find((i) => i.checkoutId === key) ?? null,
    ),
    findByOrderId: jest.fn(
      async (key: string) => saved.find((i) => i.orderId === key) ?? null,
    ),
    insert: jest.fn(async (invoice: Invoice) => {
      if (
        saved.some(
          (i) =>
            i.orderId === invoice.orderId ||
            i.checkoutId === invoice.checkoutId,
        )
      )
        throw new InvoiceConflictError();
      saved.push(invoice);
    }),
  };
  const prepared: PreparedOrder = {
    orderId: ids.order,
    tableId: ids.table,
    checkoutId: ids.checkout,
    status: 'OPEN',
    version: 2,
    totalAmount: 60000,
    items: [{ productName: 'Coffee', unitPrice: 30000, quantity: 2 }],
  };
  const orders: CheckoutOrderGateway = {
    prepareCheckout: jest.fn(async () => prepared),
    markPaid: jest.fn(async () => {}),
    abortCheckout: jest.fn(async () => {}),
  };
  const tables: TableGateway = { release: jest.fn(async () => true) };
  const runtime = {
    newInvoiceId: () => ids.invoice,
    now: () => '2026-11-30T07:00:00.000Z',
  };
  return {
    saved,
    repository,
    prepared,
    orders,
    tables,
    runtime,
    useCase: new CheckoutOrderUseCase(repository, orders, tables, runtime),
  };
}
