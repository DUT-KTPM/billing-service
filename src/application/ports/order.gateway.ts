export interface OrderSnapshot {
  id: string;
  status: 'OPEN' | 'PAID' | 'CANCELLED';
  version: number;
  isCheckingOut: boolean;
  items: {
    productName: string;
    unitPrice: number;
    quantity: number;
  }[];
}

export interface OrderGateway {
  getOrder(orderId: string): Promise<OrderSnapshot | null>;
}
