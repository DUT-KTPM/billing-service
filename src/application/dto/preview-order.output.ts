export interface PreviewOrderOutput {
  orderId: string;
  orderVersion: number;
  items: {
    productName: string;
    unitPrice: number;
    quantity: number;
    subtotal: number;
  }[];
  totalAmount: number;
}
