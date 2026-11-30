import { Invoice } from '../../domain/entities/invoice';
import { PaymentMethod } from '../../domain/enums/payment-method';
import {
  InvoiceConflictError,
  type IInvoiceRepository,
} from '../../domain/repositories/invoice.repository.interface';
import type { CheckoutOrderInput } from '../dto/checkout-order.input';
import { toInvoiceOutput, type InvoiceOutput } from '../dto/invoice.output';
import { BillingError } from '../errors/billing.error';
import type {
  CheckoutOrderGateway,
  PreparedOrder,
} from '../ports/checkout-order.gateway';
import type { CheckoutRuntime } from '../ports/checkout-runtime';
import type { TableGateway } from '../ports/table.gateway';

export interface CheckoutOrderOutput {
  invoice: InvoiceOutput;
  replayed: boolean;
}

export class CheckoutOrderUseCase {
  constructor(
    private readonly invoices: IInvoiceRepository,
    private readonly orders: CheckoutOrderGateway,
    private readonly tables: TableGateway,
    private readonly runtime: CheckoutRuntime,
  ) {}

  async execute(input: CheckoutOrderInput): Promise<CheckoutOrderOutput> {
    if (
      !Object.values(PaymentMethod).includes(input.paymentMethod) ||
      !Number.isSafeInteger(input.expectedTotal) ||
      input.expectedTotal < 1 ||
      !Number.isInteger(input.expectedOrderVersion) ||
      input.expectedOrderVersion < 1 ||
      input.expectedOrderVersion > 2147483647
    )
      throw new BillingError('VALIDATION_ERROR');

    const existing = await this.findExisting(input);
    if (existing) return { invoice: toInvoiceOutput(existing), replayed: true };

    let prepared: PreparedOrder;
    try {
      prepared = await this.orders.prepareCheckout(
        input.orderId,
        input.checkoutId,
        input.expectedOrderVersion,
      );
    } catch (error) {
      if (
        error instanceof BillingError &&
        error.code !== 'DEPENDENCY_UNAVAILABLE'
      )
        throw error;
      throw new BillingError('DEPENDENCY_UNAVAILABLE', this.uncertain(input));
    }
    let invoice: Invoice;
    try {
      if (
        prepared.orderId !== input.orderId ||
        prepared.checkoutId !== input.checkoutId ||
        prepared.status !== 'OPEN'
      ) {
        throw new Error('Invalid prepared snapshot');
      }
      invoice = new Invoice({
        id: this.runtime.newInvoiceId(),
        orderId: input.orderId,
        checkoutId: input.checkoutId,
        tableId: prepared.tableId,
        staffId: input.staffId,
        paymentMethod: input.paymentMethod,
        paidAt: this.runtime.now(),
        items: prepared.items,
      });
      if (invoice.totalAmount !== prepared.totalAmount)
        throw new Error('Invalid upstream total');
    } catch {
      throw new BillingError('DEPENDENCY_UNAVAILABLE', this.uncertain(input));
    }
    if (invoice.totalAmount !== input.expectedTotal) {
      throw new BillingError('PAYMENT_AMOUNT_CHANGED', this.uncertain(input));
    }
    try {
      await this.invoices.insert(invoice);
    } catch (error) {
      if (error instanceof InvoiceConflictError) {
        const committed = await this.findExisting(input);
        if (committed)
          return { invoice: toInvoiceOutput(committed), replayed: true };
      }
      throw new BillingError('DEPENDENCY_UNAVAILABLE', this.uncertain(input));
    }
    try {
      await this.orders.markPaid(input.orderId, input.checkoutId);
      await this.tables.release(invoice.tableId, input.orderId);
    } catch {
      throw new BillingError('DEPENDENCY_UNAVAILABLE', {
        ...this.uncertain(input),
        paymentRecorded: true,
        invoiceId: invoice.id,
      });
    }
    return { invoice: toInvoiceOutput(invoice), replayed: false };
  }

  private async findExisting(
    input: CheckoutOrderInput,
  ): Promise<Invoice | null> {
    try {
      const invoice =
        (await this.invoices.findByCheckoutId(input.checkoutId)) ??
        (await this.invoices.findByOrderId(input.orderId));
      if (invoice) {
        if (invoice.checkoutId !== input.checkoutId)
          throw new BillingError('ORDER_ALREADY_PAID');
        if (
          invoice.orderId !== input.orderId ||
          invoice.staffId !== input.staffId ||
          invoice.paymentMethod !== input.paymentMethod ||
          invoice.totalAmount !== input.expectedTotal
        ) {
          throw new BillingError('IDEMPOTENCY_KEY_REUSED');
        }
        return invoice;
      }
      return null;
    } catch (error) {
      if (error instanceof BillingError) throw error;
      throw new BillingError('DEPENDENCY_UNAVAILABLE');
    }
  }

  private uncertain(input: CheckoutOrderInput): Record<string, unknown> {
    return {
      orderId: input.orderId,
      checkoutId: input.checkoutId,
      manualReconciliationRequired: true,
    };
  }
}
