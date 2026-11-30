import type { Invoice } from '../../domain/entities/invoice';
import type { PaymentMethod } from '../../domain/enums/payment-method';
export interface InvoiceOutput {
  id: string;
  orderId: string;
  tableId: string;
  staffId: string;
  checkoutId: string;
  paymentMethod: PaymentMethod;
  paidAt: string;
  totalAmount: number;
  items: { productName: string; unitPrice: number; quantity: number }[];
}
export function toInvoiceOutput(invoice: Invoice): InvoiceOutput {
  return {
    id: invoice.id,
    orderId: invoice.orderId,
    tableId: invoice.tableId,
    staffId: invoice.staffId,
    checkoutId: invoice.checkoutId,
    paymentMethod: invoice.paymentMethod,
    paidAt: invoice.paidAt,
    totalAmount: invoice.totalAmount,
    items: invoice.items.map(({ productName, unitPrice, quantity }) => ({
      productName,
      unitPrice,
      quantity,
    })),
  };
}
