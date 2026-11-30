import type {
  OrderGateway,
  OrderSnapshot,
} from '../../application/ports/order.gateway';
import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
function isOrderSnapshot(value: unknown): value is OrderSnapshot {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    ['OPEN', 'PAID', 'CANCELLED'].includes(String(value.status)) &&
    typeof value.version === 'number' &&
    Number.isInteger(value.version) &&
    value.version >= 1 &&
    value.version <= 2147483647 &&
    typeof value.isCheckingOut === 'boolean' &&
    Array.isArray(value.items) &&
    value.items.every(
      (item: unknown) =>
        isRecord(item) &&
        typeof item.productName === 'string' &&
        typeof item.unitPrice === 'number' &&
        Number.isSafeInteger(item.unitPrice) &&
        item.unitPrice > 0 &&
        typeof item.quantity === 'number' &&
        Number.isInteger(item.quantity) &&
        item.quantity >= 1 &&
        item.quantity <= 2147483647,
    )
  );
}

export class HttpOrderGateway implements OrderGateway {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceToken: string,
  ) {}

  async getOrder(orderId: string): Promise<OrderSnapshot | null> {
    try {
      if (!this.baseUrl || !this.serviceToken) {
        throw new DependencyUnavailableError();
      }
      const base = new URL(this.baseUrl);
      if (
        !['http:', 'https:'].includes(base.protocol) ||
        base.username ||
        base.password
      ) {
        throw new DependencyUnavailableError();
      }
      const url = new URL(
        `/internal/orders/${encodeURIComponent(orderId)}`,
        base,
      );
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'X-Service-Name': 'billing',
          'X-Service-Token': this.serviceToken,
        },
        signal: AbortSignal.timeout(5000),
        redirect: 'error',
      });
      const body: unknown = await response.json();
      if (
        response.status === 404 &&
        isRecord(body) &&
        isRecord(body.error) &&
        body.error.code === 'ORDER_NOT_FOUND'
      ) {
        return null;
      }
      if (
        response.status !== 200 ||
        !isRecord(body) ||
        !isOrderSnapshot(body.data) ||
        body.data.id !== orderId
      ) {
        throw new DependencyUnavailableError();
      }
      return {
        id: body.data.id,
        status: body.data.status,
        version: body.data.version,
        isCheckingOut: body.data.isCheckingOut,
        items: body.data.items.map((item) => ({
          productName: item.productName,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
        })),
      };
    } catch {
      throw new DependencyUnavailableError();
    }
  }
}
