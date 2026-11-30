import type { Invoice } from '../entities/invoice';

export class InvoiceConflictError extends Error {}

export interface IInvoiceRepository {
  findByCheckoutId(checkoutId: string): Promise<Invoice | null>;
  findByOrderId(orderId: string): Promise<Invoice | null>;
  insert(invoice: Invoice): Promise<void>;
}
