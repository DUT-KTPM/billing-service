export type BillingErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'ACCOUNT_LOCKED'
  | 'VALIDATION_ERROR'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'ORDER_NOT_FOUND'
  | 'INVOICE_NOT_FOUND'
  | 'REVENUE_OVERFLOW'
  | 'ORDER_ALREADY_PAID'
  | 'ORDER_ALREADY_CANCELLED'
  | 'CHECKOUT_IN_PROGRESS'
  | 'ORDER_IS_EMPTY'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'PAYMENT_AMOUNT_CHANGED'
  | 'VERSION_CONFLICT';

export class BillingError extends Error {
  constructor(
    readonly code: BillingErrorCode,
    readonly details: Record<string, unknown> | null = null,
  ) {
    super(code);
  }
}
