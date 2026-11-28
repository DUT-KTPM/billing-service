# State Pattern Design – Order Service

**Dự án:** Coffee Shop Management System (CSMS) · Giai đoạn 07

## 1. Mục tiêu và phạm vi

Áp dụng GoF State Pattern cho Order Aggregate để đóng gói hành vi phụ thuộc trạng thái. Chỉ Order Service sử dụng pattern này; Table, Menu và User dùng enum và kiểm tra điều kiện thông thường. Không bổ sung REFUNDED hay CHECKOUT vào vòng đời nghiệp vụ.

Với ba trạng thái, enum và if cũng đủ đáp ứng nghiệp vụ. State Pattern được lựa chọn để thực hành đa hình, phân tách quy tắc theo trạng thái và minh họa kiến thức môn học. Đánh đổi là tăng số class và công việc khôi phục trạng thái.

## 2. Vòng đời

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> OPEN: Thêm, sửa, xóa món hợp lệ
    OPEN --> PAID: Hoàn tất checkout hợp lệ
    OPEN --> CANCELLED: Hủy đơn hợp lệ
    PAID --> [*]
    CANCELLED --> [*]
```

PAID và CANCELLED là trạng thái kết thúc, chỉ đọc. Application có thể nhận diện cancel replay trên CANCELLED hoặc invoice replay và trả dữ liệu hiện có mà không gọi hành vi mutation Domain; không vi phạm ma trận chuyển trạng thái. OPEN có thể rỗng nhưng phải có món trước thanh toán. Khóa checkout là thông tin kỹ thuật, không phải trạng thái thứ tư.

| Hành vi | OPEN bình thường | OPEN đang checkout | PAID | CANCELLED |
|---|---|---|---|---|
| Thêm/sửa/xóa món | Có | Không | Không | Không |
| Hủy đơn | Có | Không | Không | Không |
| Prepare checkout | Có, nếu không rỗng và đúng version | Retry cùng checkoutId | Không | Không |
| Mark as paid | Không | Có, đúng checkoutId và đã ghi nhận thanh toán | Retry cùng checkoutId | Không |
| Abort checkout | Không | Có, nếu xác định an toàn | Không | Không |
| Đọc đơn/tính tổng | Có | Có | Có | Có |

## 3. Vai trò các thành phần

| GoF | CSMS | Trách nhiệm |
|---|---|---|
| Context | Order | Aggregate Root, giữ state, ủy quyền và cập nhật dữ liệu |
| State | OrderState | Interface quy định hành vi phụ thuộc trạng thái |
| Concrete State | OpenState | Cho phép hành vi hợp lệ, trả về State kế tiếp |
| Concrete State | PaidState | Từ chối thay đổi đơn đã trả tiền |
| Concrete State | CancelledState | Từ chối thay đổi đơn đã hủy |
| Client | Application Use Case | Chỉ gọi phương thức nghiệp vụ của Order |

OrderStatus là enum để trao đổi và lưu trữ. OrderState là interface hành vi. Domain chỉ giữ một tham chiếu state; status được suy ra từ state.status. Không cung cấp setter trạng thái công khai.

```mermaid
classDiagram
    class Order {
        <<Aggregate Root>>
        -state: OrderState
        -items: OrderItem[]
        -checkoutId: string
        -version: number
        +addItem()
        +updateItemQuantity()
        +removeItem()
        +prepareCheckout()
        +abortCheckout()
        +markAsPaid()
        +cancel()
        +calculateTotal() Money
    }
    class OrderState {
        <<interface>>
        +status: OrderStatus
        +addItem()
        +updateItemQuantity()
        +removeItem()
        +prepareCheckout()
        +markAsPaid() OrderState
        +cancel() OrderState
    }
    class OpenState
    class PaidState
    class CancelledState
    class OrderItem
    class Money
    class OrderStatus {
        <<enumeration>>
        OPEN
        PAID
        CANCELLED
    }
    Order --> OrderState : delegates
    OrderState <|.. OpenState
    OrderState <|.. PaidState
    OrderState <|.. CancelledState
    OrderState --> OrderStatus
    OpenState ..> PaidState : returns
    OpenState ..> CancelledState : returns
    Order "1" *-- "0..*" OrderItem
    OrderItem *-- Money
```

## 4. Đa hình và chuyển trạng thái

```ts
interface OrderState { cancel(): OrderState; }
class OpenState implements OrderState {
  cancel(): OrderState { return new CancelledState(); }
}
class CancelledState implements OrderState {
  cancel(): OrderState { throw new Error('ORDER_ALREADY_CANCELLED'); }
}
class PaidState implements OrderState {
  cancel(): OrderState { throw new Error('ORDER_ALREADY_PAID'); }
}
class Order {
  private state: OrderState = new OpenState();
  cancel(): void { this.state = this.state.cancel(); }
}
```

Ví dụ rút gọn: `state` có kiểu khai báo OrderState nhưng đối tượng runtime là OpenState. Interface quy định hợp đồng, không thực thi phương thức. Dynamic dispatch gọi OpenState.cancel(), trả về CancelledState; Order mới gán tham chiếu. Nếu đang PaidState, phương thức ném lỗi trước phép gán, nên trạng thái không đổi.

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Order
    participant S as OpenState
    C->>O: cancel()
    O->>S: state.cancel()
    S-->>O: new CancelledState()
    O->>O: state = nextState
    O-->>C: Success
```

Có hai cách hợp lệ: Context quyết định State kế tiếp sau khi State kiểm tra hành vi; hoặc Concrete State trả về State kế tiếp và Context cập nhật tham chiếu. CSMS chọn cách thứ hai. Concrete State không tự sửa dữ liệu nội bộ của Aggregate. Order giữ quyền kiểm tra khóa checkout, số lượng, danh sách món và timestamp.

**Câu trả lời bảo vệ:** Khai báo `state: OrderState` thay vì `OpenState` để tham chiếu được nhiều Concrete State trong vòng đời, tận dụng đa hình và giảm phụ thuộc vào implementation. `implements` là hiện thực hóa interface, không phải kế thừa class. Việc gán được về kiểu không đồng nghĩa chuyển đổi hợp lệ về nghiệp vụ.

## 5. Ranh giới kiến trúc

- State, Order, OrderItem, Money thuộc Domain Layer; không import NestJS, ORM, HTTP hoặc Repository implementation.
- Application điều phối Use Case và giao tiếp Menu/Table/Billing qua port thích hợp; không trực tiếp sửa State.
- Infrastructure lưu enum, phục hồi State bằng mapper/rehydrate và bảo vệ concurrency bằng transaction/version.
- State Pattern không thay thế checkout lock, idempotency, optimistic locking hay local transaction.
- Billing điều phối REST đồng bộ; không lưu tiến độ hoặc tự phục hồi khi crash. Khóa checkout có thể cần đối soát thủ công sau lỗi một phần.
- Không bổ sung refund; ví dụ REFUNDED trong trao đổi chỉ phục vụ học tập.

## 6. Câu hỏi phản biện

- Vì sao không dùng Strategy? State gắn với vòng đời nội tại và chuyển trạng thái, Strategy chủ yếu thay thuật toán.
- Vì sao không có setStatus? Để tránh bỏ qua invariant.
- Vì sao vẫn có switch khi phục hồi? Đó là lựa chọn đối tượng theo dữ liệu lưu trữ, không phải phân nhánh toàn bộ hành vi.
- Vì sao dùng pattern dù ít trạng thái? Mục tiêu học tập và đóng gói hành vi; chấp nhận thêm class.
- OCP có tuyệt đối không? Không; thêm hành vi mới có thể phải chỉnh interface và nhiều State.

## 7. Tham khảo

1. Gamma, Helm, Johnson, Vlissides (1994), *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, State pattern. https://www.informit.com/store/design-patterns-elements-of-reusable-object-oriented-9780201633610
2. Refactoring.Guru, State: https://refactoring.guru/design-patterns/state
3. Refactoring.Guru, State in TypeScript: https://refactoring.guru/design-patterns/state/typescript/example
4. Martin Fowler, DDD Aggregate: https://martinfowler.com/bliki/DDD_Aggregate.html
5. Robert C. Martin, The Clean Architecture: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html

Tài liệu thiết kế, chưa phải mã nguồn đã kiểm thử. Xem `order_state_implementation.md` để biết hợp đồng triển khai và tích hợp checkout.
