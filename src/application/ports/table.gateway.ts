export interface TableGateway {
  release(tableId: string, orderId: string): Promise<boolean>;
}
