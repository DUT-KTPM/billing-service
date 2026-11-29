export class PaymentPreviewError extends Error {
  constructor(
    public readonly code:
      | 'ORDER_ALREADY_PAID'
      | 'ORDER_ALREADY_CANCELLED'
      | 'CHECKOUT_IN_PROGRESS'
      | 'ORDER_IS_EMPTY',
  ) {
    super(code);
  }
}
