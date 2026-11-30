import { Money } from './money';

export interface InvoiceItemData {
  readonly productName: string;
  readonly unitPrice: number;
  readonly quantity: number;
}

export class InvoiceItemSnapshot implements InvoiceItemData {
  readonly productName: string;
  readonly unitPrice: number;
  readonly quantity: number;

  constructor(item: InvoiceItemData) {
    if (typeof item.productName !== 'string' || !item.productName.trim()) {
      throw new Error('Product name is required');
    }
    if (item.unitPrice <= 0) throw new Error('Unit price must be positive');
    Money.from(item.unitPrice).multiply(item.quantity);
    this.productName = item.productName;
    this.unitPrice = item.unitPrice;
    this.quantity = item.quantity;
    Object.freeze(this);
  }

  subtotal(): Money {
    return Money.from(this.unitPrice).multiply(this.quantity);
  }
}
