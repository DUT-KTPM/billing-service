import type {
  OrderGateway,
  OrderSnapshot,
} from '../../application/ports/order.gateway';
import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';
import {
  isOrderVersion,
  parseOrderItems,
} from '../external-dtos/order-response.dto';
import { InternalHttpClient } from './internal-http.client';

export class HttpOrderGateway implements OrderGateway {
  constructor(private readonly client: InternalHttpClient) {}

  async getOrder(orderId: string): Promise<OrderSnapshot | null> {
    const { status, data, errorCode } = await this.client.request(
      `/internal/orders/${encodeURIComponent(orderId)}`,
    );
    if (status === 404 && errorCode === 'ORDER_NOT_FOUND') return null;
    const items = parseOrderItems(data?.items);
    if (
      status !== 200 ||
      !data ||
      data.id !== orderId ||
      (data.status !== 'OPEN' &&
        data.status !== 'PAID' &&
        data.status !== 'CANCELLED') ||
      !isOrderVersion(data.version) ||
      typeof data.isCheckingOut !== 'boolean' ||
      !items
    )
      throw new DependencyUnavailableError();
    return {
      id: orderId,
      status: data.status,
      version: data.version,
      isCheckingOut: data.isCheckingOut,
      items,
    };
  }
}
