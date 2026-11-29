import type { OrderGateway } from '../ports/order.gateway';
import type { PreviewOrderOutput } from '../dto/preview-order.output';
import { calculatePaymentPreview } from '../../domain/services/payment-preview';
import { PreviewOrderError } from '../errors/preview-order.error';

export class PreviewOrderUseCase {
  constructor(private readonly orderGateway: OrderGateway) {}

  async execute(orderId: string): Promise<PreviewOrderOutput> {
    const order = await this.orderGateway.getOrder(orderId);
    if (!order) {
      throw new PreviewOrderError();
    }
    const preview = calculatePaymentPreview({
      status: order.status,
      isCheckingOut: order.isCheckingOut,
      items: order.items,
    });

    return {
      orderId: order.id,
      orderVersion: order.version,
      items: preview.items,
      totalAmount: preview.totalAmount,
    };
  }
}
