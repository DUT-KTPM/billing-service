import { PaymentMethod } from '../enums/payment-method';
import {
  InvoiceItemSnapshot,
  type InvoiceItemData,
} from '../value-objects/invoice-item-snapshot';
import { Money } from '../value-objects/money';

export interface InvoiceData {
  readonly id: string;
  readonly orderId: string;
  readonly tableId: string;
  readonly staffId: string;
  readonly checkoutId: string;
  readonly paymentMethod: PaymentMethod;
  readonly paidAt: string;
  readonly items: readonly InvoiceItemData[];
}

export class Invoice {
  readonly id: string;
  readonly orderId: string;
  readonly tableId: string;
  readonly staffId: string;
  readonly checkoutId: string;
  readonly paymentMethod: PaymentMethod;
  readonly paidAt: string;
  readonly items: readonly InvoiceItemSnapshot[];
  readonly totalAmount: number;

  constructor(data: InvoiceData) {
    for (const id of [
      data.id,
      data.orderId,
      data.tableId,
      data.staffId,
      data.checkoutId,
    ]) {
      if (typeof id !== 'string' || !id.trim())
        throw new Error('Invoice identity is required');
    }
    if (!Object.values(PaymentMethod).includes(data.paymentMethod)) {
      throw new Error('Invalid payment method');
    }
    if (!Number.isFinite(Date.parse(data.paidAt)))
      throw new Error('Invalid payment date');
    if (data.items.length === 0) throw new Error('Invoice must contain items');
    this.id = data.id;
    this.orderId = data.orderId;
    this.tableId = data.tableId;
    this.staffId = data.staffId;
    this.checkoutId = data.checkoutId;
    this.paymentMethod = data.paymentMethod;
    this.paidAt = new Date(data.paidAt).toISOString();
    this.items = Object.freeze(
      data.items.map((item) => new InvoiceItemSnapshot(item)),
    );
    this.totalAmount = this.items
      .reduce((sum, item) => sum.add(item.subtotal()), Money.from(0))
      .toNumber();
    Object.freeze(this);
  }
}
