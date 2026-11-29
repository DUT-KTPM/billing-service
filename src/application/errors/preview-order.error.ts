export class PreviewOrderError extends Error {
  readonly code = 'ORDER_NOT_FOUND';

  constructor() {
    super('Order not found');
  }
}
