import { PaymentPreviewError } from '../errors/payment-preview.error';
import { Money } from '../value-objects/money';
export interface PreviewSource {
  status: 'OPEN' | 'PAID' | 'CANCELLED';
  isCheckingOut: boolean;
  items: ReadonlyArray<{
    productName: string;
    unitPrice: number;
    quantity: number;
  }>;
}

export function calculatePaymentPreview(source: PreviewSource) {
  if (source.status === 'PAID') {
    throw new PaymentPreviewError('ORDER_ALREADY_PAID');
  }
  if (source.status === 'CANCELLED') {
    throw new PaymentPreviewError('ORDER_ALREADY_CANCELLED');
  }
  if (source.isCheckingOut) {
    throw new PaymentPreviewError('CHECKOUT_IN_PROGRESS');
  }
  if (source.items.length === 0) {
    throw new PaymentPreviewError('ORDER_IS_EMPTY');
  }

  let total = Money.from(0);
  const items = source.items.map((item) => {
    if (item.unitPrice <= 0) {
      throw new Error('Unit price must be positive');
    }
    const subtotal = Money.from(item.unitPrice).multiply(item.quantity);
    total = total.add(subtotal);
    return { ...item, subtotal: subtotal.toNumber() };
  });

  return { items, totalAmount: total.toNumber() };
}
