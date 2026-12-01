import type {
  IInvoiceRepository,
  InvoicePage,
  DailyRevenueTotals,
} from '../../domain/repositories/invoice.repository.interface';
import type { Invoice } from '../../domain/entities/invoice';
import type {
  CheckoutOrderGateway,
  PreparedOrder,
} from '../../application/ports/checkout-order.gateway';
import type { TableGateway } from '../../application/ports/table.gateway';
import type {
  UserGateway,
  UserAccount,
} from '../../application/ports/user.gateway';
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
export class UnavailableCheckoutOrderGateway implements CheckoutOrderGateway {
  prepareCheckout(): Promise<PreparedOrder> {
    return unavailable();
  }
  markPaid(): Promise<void> {
    return unavailable();
  }
  abortCheckout(): Promise<void> {
    return unavailable();
  }
}
export class UnavailableTableGateway implements TableGateway {
  release(): Promise<boolean> {
    return unavailable();
  }
}
export class UnavailableUserGateway implements UserGateway {
  getAuthStatus(): Promise<UserAccount | null> {
    return unavailable();
  }
}
