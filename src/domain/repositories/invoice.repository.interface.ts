import type { Invoice } from '../entities/invoice';

export class InvoiceConflictError extends Error {}

export interface InvoiceDateRange {
  /** UTC instants: paidAt >= fromInclusive AND paidAt < toExclusive. */
  readonly fromInclusive: string;
  readonly toExclusive: string;
}

export interface InvoiceListQuery {
  readonly dateRange?: InvoiceDateRange;
  readonly page: number;
  readonly limit: number;
}

export interface InvoicePage {
  readonly invoices: readonly Invoice[];
  readonly total: bigint;
}

export interface DailyRevenueTotals {
  readonly totalRevenue: bigint;
  readonly invoiceCount: bigint;
  readonly cashRevenue: bigint;
  readonly bankTransferRevenue: bigint;
}

export interface IInvoiceRepository {
  /** Read committed invoices only; never query another service's storage. */
  findById(id: string): Promise<Invoice | null>;
  findByCheckoutId(checkoutId: string): Promise<Invoice | null>;
  findByOrderId(orderId: string): Promise<Invoice | null>;
  /**
   * Filter before pagination; paidAt DESC, id DESC breaks timestamp ties.
   * Page and exact total must describe the same committed read snapshot.
   * An empty/out-of-range page returns [] and the matching total.
   */
  list(query: InvoiceListQuery): Promise<InvoicePage>;
  /**
   * Aggregate all recorded invoices in the range, including invoices whose
   * downstream mark-paid/release failed. No joins to Order/Table.
   * SUM/COUNT must remain exact (SQL numeric/bigint -> bigint, never Number).
   * No invoices returns four 0n values. Do not load all invoices to aggregate.
   */
  aggregateRevenue(dateRange: InvoiceDateRange): Promise<DailyRevenueTotals>;
  /**
   * Atomically insert the immutable invoice and its line snapshots in a local
   * transaction. Resolve only AFTER commit is confirmed; no REST calls inside.
   * Enforce UNIQUE(order_id), UNIQUE(checkout_id NOT NULL) in persistence.
   * Throw InvoiceConflictError only for a confirmed uniqueness conflict after
   * rollback, with the winning committed row visible to subsequent lookups.
   * A timeout/lost commit acknowledgement is an ordinary rejection with UNKNOWN
   * outcome, never proof of no payment and never an InvoiceConflictError.
   * Do not retry writes, update existing invoices or compensate automatically.
   */
  insert(invoice: Invoice): Promise<void>;
}
