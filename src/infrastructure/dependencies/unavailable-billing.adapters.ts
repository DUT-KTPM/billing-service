import type {
  IInvoiceRepository,
  InvoicePage,
  DailyRevenueTotals,
} from '../../domain/repositories/invoice.repository.interface';
import type { Invoice } from '../../domain/entities/invoice';
import { BillingError } from '../../application/errors/billing.error';

function unavailable<T>(): Promise<T> {
  return Promise.reject(new BillingError('DEPENDENCY_UNAVAILABLE'));
}
export class UnavailableInvoiceRepository implements IInvoiceRepository {
  findById(): Promise<Invoice | null> {
    return unavailable();
  }
  list(): Promise<InvoicePage> {
    return unavailable();
  }
  aggregateRevenue(): Promise<DailyRevenueTotals> {
    return unavailable();
  }
  findByCheckoutId(): Promise<Invoice | null> {
    return unavailable();
  }
  findByOrderId(): Promise<Invoice | null> {
    return unavailable();
  }
  insert(): Promise<void> {
    return unavailable();
  }
}
