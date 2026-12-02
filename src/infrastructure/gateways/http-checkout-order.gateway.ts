import { BillingError } from '../../application/errors/billing.error';
import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';
import type {
  CheckoutOrderGateway,
  PreparedOrder,
} from '../../application/ports/checkout-order.gateway';
import {
  isOrderVersion,
  isPositiveInteger,
  isUuid,
  parseOrderItems,
} from '../external-dtos/order-response.dto';
import { InternalHttpClient } from './internal-http.client';

export class HttpCheckoutOrderGateway implements CheckoutOrderGateway {
  constructor(private readonly client: InternalHttpClient) {}

  async prepareCheckout(
    orderId: string,
    checkoutId: string,
    expectedVersion: number,
  ): Promise<PreparedOrder> {
    const { status, data, errorCode } = await this.client.request(
      this.path(orderId, 'prepare-checkout'),
      { checkoutId, expectedVersion },
    );
    if (status === 404 && errorCode === 'ORDER_NOT_FOUND')
      throw new BillingError(errorCode);
    if (status === 422 && errorCode === 'ORDER_IS_EMPTY')
      throw new BillingError(errorCode);
    if (
      status === 409 &&
      (errorCode === 'CHECKOUT_IN_PROGRESS' ||
        errorCode === 'ORDER_ALREADY_CANCELLED' ||
        errorCode === 'ORDER_ALREADY_PAID' ||
        errorCode === 'VERSION_CONFLICT')
    )
      throw new BillingError(errorCode);

    const items = parseOrderItems(data?.items);
    if (
      status !== 200 ||
      !data ||
      data.orderId !== orderId ||
      data.checkoutId !== checkoutId ||
      !isUuid(data.tableId) ||
      data.status !== 'OPEN' ||
      !isOrderVersion(data.version) ||
      !isPositiveInteger(data.totalAmount) ||
      !items?.length
    )
      throw new DependencyUnavailableError();
    return {
      orderId,
      checkoutId,
      tableId: data.tableId,
      status: data.status,
      version: data.version,
      totalAmount: data.totalAmount,
      items,
    };
  }

  async markPaid(orderId: string, checkoutId: string): Promise<void> {
    const { status, data } = await this.client.request(
      this.path(orderId, 'mark-paid'),
      { checkoutId },
    );
    if (
      status !== 200 ||
      !data ||
      data.orderId !== orderId ||
      data.status !== 'PAID' ||
      !isOrderVersion(data.version) ||
      typeof data.closedAt !== 'string' ||
      !Number.isFinite(Date.parse(data.closedAt))
    )
      throw new DependencyUnavailableError();
  }

  async abortCheckout(orderId: string, checkoutId: string): Promise<void> {
    const { status, data } = await this.client.request(
      this.path(orderId, 'abort-checkout'),
      { checkoutId },
    );
    if (
      status !== 200 ||
      !data ||
      data.orderId !== orderId ||
      typeof data.aborted !== 'boolean' ||
      data.isCheckingOut !== false ||
      !isOrderVersion(data.version)
    )
      throw new DependencyUnavailableError();
  }

  private path(orderId: string, operation: string): string {
    return `/internal/orders/${encodeURIComponent(orderId)}/${operation}`;
  }
}
