import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';
import type { TableGateway } from '../../application/ports/table.gateway';
import { isUuid } from '../external-dtos/order-response.dto';
import { InternalHttpClient } from './internal-http.client';

export class HttpTableGateway implements TableGateway {
  constructor(private readonly client: InternalHttpClient) {}

  async release(tableId: string, orderId: string): Promise<boolean> {
    const { status, data } = await this.client.request(
      `/internal/tables/${encodeURIComponent(tableId)}/release`,
      { orderId },
    );
    if (status !== 200 || !data || typeof data.released !== 'boolean')
      throw new DependencyUnavailableError();
    if (
      data.released &&
      data.status === 'AVAILABLE' &&
      data.currentOrderId === null
    )
      return true;
    if (
      !data.released &&
      (((data.status === 'AVAILABLE' || data.status === 'INACTIVE') &&
        data.currentOrderId === null) ||
        (data.status === 'OCCUPIED' &&
          isUuid(data.currentOrderId) &&
          data.currentOrderId.toLowerCase() !== orderId.toLowerCase()))
    )
      return false;
    throw new DependencyUnavailableError();
  }
}
