import type { InvoiceItemData } from '../../domain/value-objects/invoice-item-snapshot';

export interface PreparedOrder {
  readonly orderId: string;
  readonly tableId: string;
  readonly checkoutId: string;
  readonly status: 'OPEN';
  readonly version: number;
  readonly items: readonly InvoiceItemData[];
  readonly totalAmount: number;
}

export interface CheckoutOrderGateway {
  prepareCheckout(
    orderId: string,
    checkoutId: string,
    expectedVersion: number,
  ): Promise<PreparedOrder>;
  markPaid(orderId: string, checkoutId: string): Promise<void>;
  /**
   * Caller must prove no invoice exists and no insert/commit or concurrent
   * checkout remains unresolved. A timeout alone never permits abort.
   * The current checkout use case deliberately never invokes this operation.
   */
  abortCheckout(orderId: string, checkoutId: string): Promise<void>;
}
