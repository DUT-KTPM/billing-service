import type { PaymentMethod } from '../../domain/enums/payment-method';
export interface CheckoutOrderInput {
  readonly orderId: string;
  readonly checkoutId: string;
  readonly staffId: string;
  readonly paymentMethod: PaymentMethod;
  readonly expectedOrderVersion: number;
  readonly expectedTotal: number;
}
