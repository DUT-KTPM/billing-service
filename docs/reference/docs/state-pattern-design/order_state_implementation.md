# Order State Implementation – hướng dẫn triển khai

**CSMS · Order Service · Giai đoạn 07**

Tài liệu dành cho người phụ trách Order Service và Codex. Người phụ trách Billing cần đọc mục checkout và retry. Các đoạn TypeScript là minh họa, không phải bộ mã chạy độc lập đã kiểm thử. Database Design tham chiếu tại docs/db-design/; endpoint và DTO chính thức theo docs/api-doc/ của infrastructure.

## 1. Cấu trúc thư mục

```text
CSMS-workspace/order-service/src/
├── domain/
│   ├── entities/order.ts
│   ├── entities/order-item.ts
│   ├── value-objects/money.ts
│   ├── errors/                    # domain errors thuần TypeScript
│   ├── enums/order-status.ts
│   ├── states/
│   │   ├── order-state.interface.ts
│   │   ├── open.state.ts
│   │   ├── paid.state.ts
│   │   ├── cancelled.state.ts
│   │   └── restore-order-state.ts
│   └── repositories/order.repository.interface.ts
├── application/
│   ├── use-cases/
│   ├── ports/
│   └── dto/
├── infrastructure/
│   ├── persistence/               # entities, mappers, repositories, migrations
│   ├── external-dtos/             # wire DTO Menu/Table/User
│   └── gateways/
└── presentation/
    ├── controllers/
    ├── dto/                       # requests, responses, internal API DTOs
    ├── guards/
    ├── decorators/
    └── filters/
```

## 2. State interface và implementations

```ts
export enum OrderStatus {
  OPEN = 'OPEN', PAID = 'PAID', CANCELLED = 'CANCELLED'
}
export interface OrderState {
  readonly status: OrderStatus;
  addItem(): void;
  updateItemQuantity(): void;
  removeItem(): void;
  prepareCheckout(): void;
  markAsPaid(): OrderState;
  cancel(): OrderState;
}
class OpenState implements OrderState {
  readonly status = OrderStatus.OPEN;
  addItem(): void {}
  updateItemQuantity(): void {}
  removeItem(): void {}
  prepareCheckout(): void {}
  markAsPaid(): OrderState { return new PaidState(); }
  cancel(): OrderState { return new CancelledState(); }
}
class PaidState implements OrderState {
  readonly status = OrderStatus.PAID;
  addItem(): never { throw new Error('ORDER_ALREADY_PAID'); }
  updateItemQuantity(): never { throw new Error('ORDER_ALREADY_PAID'); }
  removeItem(): never { throw new Error('ORDER_ALREADY_PAID'); }
  prepareCheckout(): never { throw new Error('ORDER_ALREADY_PAID'); }
  markAsPaid(): never { throw new Error('ORDER_ALREADY_PAID'); }
  cancel(): never { throw new Error('ORDER_ALREADY_PAID'); }
}
class CancelledState implements OrderState {
  readonly status = OrderStatus.CANCELLED;
  addItem(): never { throw new Error('ORDER_ALREADY_CANCELLED'); }
  updateItemQuantity(): never { throw new Error('ORDER_ALREADY_CANCELLED'); }
  removeItem(): never { throw new Error('ORDER_ALREADY_CANCELLED'); }
  prepareCheckout(): never { throw new Error('ORDER_ALREADY_CANCELLED'); }
  markAsPaid(): never { throw new Error('ORDER_ALREADY_CANCELLED'); }
  cancel(): never { throw new Error('ORDER_ALREADY_CANCELLED'); }
}
```

OpenState cho phép tiếp tục; Aggregate thực hiện mutation. Không expose items hoặc State dưới dạng tham chiếu mutable ra ngoài.

## 3. Order Aggregate

Giữ id, tableId, staffId, items, state, checkoutId, version, createdAt, updatedAt, closedAt. `status` là getter đọc state.status. Chỉ Order mới được chỉnh sửa OrderItem. Tham chiếu cross-service bằng ID; không truy cập database khác.

Ví dụ các phương thức bên trong Order (rút gọn):

```ts
get status(): OrderStatus { return this.state.status; }
private ensureNotCheckingOut(): void {
  if (this.checkoutId !== null) throw new Error('CHECKOUT_IN_PROGRESS');
}
addItem(item: OrderItem): void {
  this.state.addItem();
  this.ensureNotCheckingOut();
  // Validate and copy item; merge only matching productId and unitPrice.
  // Implement merge and quantity validation before saving.
  this.items.push(item); // minh họa, không phải logic gộp hoàn chỉnh
}
cancel(): void {
  this.ensureNotCheckingOut();
  this.state = this.state.cancel();
  this.closedAt = new Date();
}
```

`updateItemQuantity` và `removeItem` cũng phải kiểm tra State và khóa checkout trước mutation. Số lượng là số nguyên dương; xóa dùng hành vi riêng. Order mới có thể rỗng. Money dùng số nguyên VND an toàn, không âm. Tổng tiền bằng tổng thành tiền từng dòng. Khi thêm món, Application lấy giá/tên/trạng thái bán từ Menu; chỉ món AVAILABLE mới được thêm. Không ghi đè giá cũ khi giá hiện tại thay đổi. Nếu tăng số lượng vì khách gọi thêm, áp dụng giá hiện tại cho phần tăng; nếu khác giá tạo dòng mới. Giảm số lượng giữ giá snapshot của dòng hiện có.

## 4. Checkout lock và REST đồng bộ

| Status | checkoutId | Ý nghĩa |
|---|---|---|
| OPEN | null | Có thể chỉnh sửa |
| OPEN | UUID | Đang khóa để thanh toán |
| PAID | UUID | Giữ định danh để mark-paid cùng ID là no-op |
| CANCELLED | null | Đơn đã hủy |

Billing gọi prepare-checkout → ghi invoice → mark-paid → release trực tiếp qua synchronous REST. Invoice có checkout_id UNIQUE và order_id UNIQUE. Không lưu tiến độ/đối tượng điều phối riêng. Nếu process crash, khóa có thể còn và Order/Table có thể chưa đồng bộ; cần đối soát thủ công, không tự tiếp tục hoặc mở khóa theo timeout.

### prepareCheckout

Kiểm tra OPEN, UUID hợp lệ, nonempty và expectedVersion. Cùng checkoutId đang giữ khóa trả snapshot trước nhánh kiểm tra expectedVersion cũ; checkout khác báo CHECKOUT_IN_PROGRESS. Lưu khóa qua local transaction/CAS. Billing xác minh tổng snapshot khớp expectedTotal trước insert invoice.

```ts
prepareCheckout(checkoutId: string, expectedVersion: number): void {
  if (!checkoutId.trim()) throw new Error('INVALID_CHECKOUT_ID');
  this.state.prepareCheckout();
  if (this.checkoutId === checkoutId) return;
  this.ensureNotCheckingOut();
  if (this.version !== expectedVersion) throw new Error('VERSION_CONFLICT');
  if (this.items.length === 0) throw new Error('ORDER_IS_EMPTY');
  this.checkoutId = checkoutId;
}
```

### markAsPaid

Chỉ Billing gọi sau khi invoice commit. PAID cùng checkoutId là retry no-op; không đổi closedAt/version. Order không truy cập neondb (billing-service).

```ts
markAsPaid(checkoutId: string): void {
  if (!checkoutId.trim()) throw new Error('INVALID_CHECKOUT_ID');
  if (this.status === OrderStatus.PAID && this.checkoutId === checkoutId) return;
  if (this.checkoutId === null || this.checkoutId !== checkoutId)
    throw new Error('INVALID_CHECKOUT_ID');
  this.state = this.state.markAsPaid();
  this.closedAt = new Date();
}
```

### abortCheckout — compensation có điều kiện

Chỉ Billing gọi trong một request đang chạy khi biết chắc chưa ghi invoice, không có insert/commit/request cạnh tranh chưa rõ kết quả. Timeout hoặc chỉ nhìn thấy chưa có invoice không đủ kết luận an toàn. Không bao giờ abort sau khi invoice tồn tại. Không lưu lịch sử abort để chặn prepare đến trễ; giới hạn delayed request được chấp nhận cho MVP.

```ts
abortCheckout(checkoutId: string): void {
  if (!checkoutId.trim()) throw new Error('INVALID_CHECKOUT_ID');
  this.state.prepareCheckout();
  if (this.checkoutId === null) return;
  if (this.checkoutId !== checkoutId) throw new Error('INVALID_CHECKOUT_ID');
  this.checkoutId = null;
}
```

Đây là kiểm tra invariant cục bộ minh họa. Billing phải bảo đảm điều kiện compensation; Order không tự biết invoice đã được lưu ở service khác. Không coi đoạn code là bảo đảm chịu lỗi phân tán.

### Kết quả và retry

- Create Order dùng orderId ổn định; replay trả Order hiện tại trước occupy. Cancel đã CANCELLED không chuyển lại OPEN.
- Billing kiểm tra invoice theo checkoutId trước prepare. Replay cùng dữ liệu trả invoice và không chạy mark-paid/release lại; không thu tiền lần hai.
- Invoice đã commit nhưng downstream lỗi: giữ invoice, trả DEPENDENCY_UNAVAILABLE với paymentRecorded=true và thông tin cần đối soát; không rollback thanh toán.
- Process crash hoặc request đến trễ: không tự sửa trạng thái; nhân viên có thể phải đối soát thủ công. Không có API tiến độ.

## 5. Persistence và concurrency

Lưu enum status, không serialize State class. Mapper khôi phục Domain bằng `Order.rehydrate()` với id, items, status, checkoutId, version, timestamps; không gọi logic create rồi làm mất dữ liệu lịch sử.

```ts
function restoreOrderState(status: OrderStatus): OrderState {
  switch (status) {
    case OrderStatus.OPEN: return new OpenState();
    case OrderStatus.PAID: return new PaidState();
    case OrderStatus.CANCELLED: return new CancelledState();
    default: throw new Error('INVALID_ORDER_STATUS');
  }
}
```

`Order.create()` tạo đơn OPEN mới, `rehydrate()` phục hồi dữ liệu hợp lệ đã lưu. Mapper và repository thuộc Infrastructure. Dùng local transaction khi cập nhật Order và OrderItems. Cập nhật version theo compare-and-swap, ví dụ:

```sql
UPDATE orders SET status = :newStatus,
    checkout_id = :checkoutId, version = version + 1
WHERE id = :orderId AND version = :expectedVersion;
```

Nếu không cập nhật được dòng nào, rollback toàn bộ mutation và báo conflict. Retry phải đọc lại dữ liệu và kiểm tra invariant. Riêng checkout nếu preview đã lỗi thời thì yêu cầu xác nhận lại, không tự chấp nhận số tiền mới. Thao tác idempotent không mutation không cần tăng version. SQL trên chỉ minh họa, chưa phải schema hoặc query hoàn chỉnh.

## 6. Test checklist

- [ ] ST-01 Order mới OPEN.
- [ ] ST-02 Thêm món OPEN thành công.
- [ ] ST-03 Sửa số lượng hợp lệ; số lượng không hợp lệ bị từ chối.
- [ ] ST-04 Xóa món OPEN thành công.
- [ ] ST-05 Đơn rỗng không checkout được.
- [ ] ST-06 OPEN chuyển PAID đúng checkoutId.
- [ ] ST-07 OPEN chuyển CANCELLED khi không khóa.
- [ ] ST-08 PAID từ chối mọi chỉnh sửa và hủy.
- [ ] ST-09 CANCELLED từ chối chỉnh sửa và thanh toán.
- [ ] ST-10 Đang checkout không chỉnh sửa món.
- [ ] ST-11 Đang checkout không hủy đơn.
- [ ] ST-12 Checkout ID sai/rỗng bị từ chối.
- [ ] ST-13 Retry markAsPaid cùng ID không đổi dữ liệu/timestamp.
- [ ] ST-14 Abort hợp lệ mở khóa; sai ID bị từ chối.
- [ ] ST-15 Rehydrate đúng cả ba State, không mất metadata.

Kiểm thử bổ sung: giá thay đổi khi gọi thêm món; retry prepare cùng ID; preview version lỗi thời; hai thao tác cạnh tranh cùng version; rollback OrderItems khi save lỗi; invoice unique theo orderId/checkoutId; release cũ không ảnh hưởng bàn của đơn mới; lỗi sau invoice commit trả thông tin đối soát và không thu tiền lại. Không đặt tiêu chí tự động phục hồi khi crash hoặc chống mọi delayed request.

## 7. Quy tắc triển khai và nguồn

Đọc `AGENTS.md`, `docs/domain-model-design/`, `docs/clean-architecture/`, `docs/microservices-design/data_consistency.md` và `state_pattern_design.md` trước khi viết code. Không bổ sung trạng thái REFUNDED hoặc CHECKOUT. Không tạo OrderItemRepository độc lập. Không truy cập database ngoài Order Service.

Tham khảo: https://refactoring.guru/design-patterns/state/typescript/example ; https://martinfowler.com/bliki/DDD_Aggregate.html ; https://microservices.io/patterns/data/database-per-service.html .

Endpoint theo docs/api-doc/; schema chỉ 6 bảng. Bản thiết kế MVP chấp nhận đối soát thủ công khi partial failure/crash/delayed request. Rehydrate State là ánh xạ dữ liệu khi đọc Aggregate, không phải tự động phục hồi nghiệp vụ.
