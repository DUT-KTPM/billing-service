# CSMS — Domain Model Design (Tactical DDD cơ bản)

## 1. Mục tiêu và phạm vi

Thiết kế mô hình nghiệp vụ cho 5 service đã xác định trong Strategic DDD. Chỉ áp dụng Entity, Value Object, Aggregate/Aggregate Root và Repository. Không bổ sung Domain Event, Event Sourcing, Factory hay Domain Service khi chưa cần thiết. Đây là thiết kế đề xuất, không phải database schema hoặc mã nguồn đã kiểm thử.

- Entity: đối tượng có danh tính nghiệp vụ ổn định.
- Value Object: đối tượng được xác định theo giá trị, bất biến.
- Aggregate: nhóm đối tượng có ranh giới nhất quán; Aggregate Root kiểm soát thay đổi bên trong nhóm.
- Repository: giao diện truy xuất và lưu Aggregate, không phụ thuộc ORM hay SQL.

## 2. User Service

Entity `User`: id, username, passwordHash, fullName, role, status, createdAt, updatedAt.

| Hành vi | Trách nhiệm |
|---|---|
| updateProfile() | Cập nhật thông tin |
| changeRole() | Đổi vai trò MANAGER/STAFF |
| lock(), unlock() | Khóa/mở tài khoản |
| isActive() | Kiểm tra ACTIVE |

`Role`: MANAGER, STAFF. `AccountStatus`: ACTIVE, LOCKED.

`IUserRepository`: findById, findByUsername, findAll, save.

Username duy nhất (kiểm tra và ràng buộc DB); tài khoản khóa không được truy cập chức năng bảo vệ. Xác thực mật khẩu, JWT và kiểm tra quyền được điều phối ở Application, sử dụng adapter hạ tầng. Không trả passwordHash ra API.

## 3. Menu Service

- `Product`: id, name, description, sellingPrice, category (ProductCategory), imageUrl (tùy chọn), status, createdAt, updatedAt.
- `ProductCategory` là enum cố định DRINK, CAKE, SNACK trong Domain/enums; category là giá trị của Product. Không có Category Entity, Category Repository, bảng categories hoặc CRUD danh mục.

| Hành vi Product | Trách nhiệm |
|---|---|
| updateInfo() | Cập nhật thông tin |
| changePrice() | Đổi giá (số nguyên VND dương) |
| enableSelling(), disableSelling() | Mở/ngừng bán |
| isAvailable() | Kiểm tra trạng thái bán |

`ProductStatus`: AVAILABLE, UNAVAILABLE.

`IProductRepository`: findById, findAll, save.

Món ngừng bán không được thêm mới vào đơn; thay đổi giá không tác động đến OrderItem đã ghi nhận. Không chia sẻ trực tiếp class Domain hay database với Order.

## 4. Table Service

Entity `Table`: id, name, capacity, status, currentOrderId (nullable), createdAt, updatedAt.

| Hành vi | Quy tắc |
|---|---|
| updateInfo() | Manager hoặc Staff cập nhật thông tin |
| occupy(orderId) | AVAILABLE → OCCUPIED; ghi currentOrderId |
| release(orderId) | Chỉ giải phóng đúng đơn sở hữu bàn; xóa currentOrderId |
| deactivate() | AVAILABLE → INACTIVE |
| activate() | INACTIVE → AVAILABLE |
| isAvailable() | Kiểm tra trạng thái |

`TableStatus`: AVAILABLE, OCCUPIED, INACTIVE. Không ngừng sử dụng bàn đang OCCUPIED. Mỗi bàn tối đa một đơn đang hoạt động. Retry cùng orderId không được chiếm hoặc giải phóng nhầm bàn của đơn khác.

`ITableRepository`: findById, findAll, save, tryOccupy, releaseIfOwned. Thao tác chiếm dụng, giải phóng và thay đổi trạng thái cạnh tranh cần cập nhật nguyên tử/kiểm soát đồng thời ở database; kiểm tra trong Entity không đủ để ngăn race condition. Không dùng State Pattern riêng cho Table.

## 5. Order Service — Core Subdomain

### 5.1. Aggregate

`Order` là Aggregate Root; chứa 0..N `OrderItem` (Entity) và Money (Value Object). Chỉ thay đổi món thông qua Order. Không có OrderItemRepository độc lập.

| Thuộc tính Order | Ý nghĩa |
|---|---|
| id | Mã đơn |
| tableId | Tham chiếu bàn |
| staffId | Nhân viên tạo đơn |
| items | Danh sách món |
| status | OPEN, PAID, CANCELLED |
| version | Kiểm soát cập nhật đồng thời |
| checkoutId | Định danh khóa thanh toán, nullable |
| createdAt, updatedAt, closedAt | Thời điểm tạo, cập nhật, kết thúc (closedAt nullable) |

| Hành vi | Trách nhiệm |
|---|---|
| addItem() | Thêm món khi OPEN và không bị khóa |
| updateItemQuantity() | Sửa số lượng hợp lệ khi được phép |
| removeItem() | Xóa món khi được phép |
| calculateTotal() | Tổng thành tiền các dòng |
| prepareCheckout() | Kiểm tra OPEN, có món, phiên bản hợp lệ; khóa theo checkoutId, trả snapshot ổn định |
| abortCheckout() | Hủy khóa đúng checkoutId khi xác định an toàn, chưa ghi nhận thanh toán |
| markAsPaid() | Xác nhận giao dịch đúng checkoutId, chuyển PAID; retry không tạo hiệu ứng mới |
| cancel() | Chuyển CANCELLED nếu OPEN và không bị khóa |

State Pattern: OrderState, OpenState, PaidState, CancelledState; xem docs/state-pattern-design/. Không bổ sung trạng thái pha chế/phục vụ. Khóa checkout là thông tin kỹ thuật, không phải trạng thái nghiệp vụ thứ tư.

### 5.2. OrderItem

Thuộc tính: id, productId, productName, unitPrice (Money), quantity.

Hành vi: changeQuantity(), calculateSubtotal(). Số lượng là số nguyên dương. Giá và tên được ghi nhận tại thời điểm thêm món. Khi gọi thêm cùng Product ID và cùng đơn giá có thể gộp dòng; khác đơn giá thì tạo dòng mới. Ví dụ 2 ly giá 30.000 và 1 ly giá 35.000 có tổng 95.000 VND. Việc tăng số lượng là nghiệp vụ gọi thêm phải kiểm tra giá và trạng thái bán hiện tại; không dùng thao tác sửa số lượng để bỏ qua quy tắc giá.

### 5.3. Money

Value Object bất biến: amount (số nguyên VND không âm, trong miền số an toàn). Hành vi add(other), multiply(quantity), equals(other); trả Money mới khi tính toán. Giá bán món phải dương, tổng đơn rỗng có thể bằng 0. Không cần currency vì chỉ dùng VND.

### 5.4. Repository và bất biến

`IOrderRepository`: findById, findOpenByTableId, findAll, save (kiểm soát version). Lưu Order cùng các OrderItem trong transaction cục bộ.

- Một bàn tối đa một đơn OPEN; phối hợp Table Service và ràng buộc dữ liệu.
- Chỉ OPEN không bị khóa mới được chỉnh sửa/hủy; PAID và CANCELLED là trạng thái kết thúc.
- Đơn rỗng có thể tồn tại nhưng không được thanh toán.
- Menu Service cung cấp dữ liệu món qua API; không truy cập neondb (menu-service).
- Không giải phóng bàn khi chưa xác định kết quả thanh toán hoặc tạo đơn; tuân theo thiết kế data_consistency.md.

## 6. Billing Service

### 6.1. Invoice

Entity `Invoice` (Aggregate Root): id, checkoutId (định danh retry thanh toán), orderId, tableId, staffId (người xác nhận thanh toán), items (InvoiceItemSnapshot[]), totalAmount (Money), paymentMethod, paidAt.

Hành vi create() (khởi tạo từ snapshot hợp lệ), getTotal(). Invoice đã ghi nhận không có hành vi sửa hoặc xóa. `PaymentMethod`: CASH, BANK_TRANSFER; xác nhận thủ công.

### 6.2. InvoiceItemSnapshot — Value Object đã thống nhất giữ lại

Thuộc tính bất biến: productName, unitPrice (Money), quantity (số nguyên dương). Hành vi calculateSubtotal(). Không cần ID nghiệp vụ riêng vì không có nghiệp vụ chỉnh sửa từng dòng hóa đơn.

Khi thanh toán, Billing lấy snapshot ổn định từ Order API, lưu cùng Invoice trong neondb (billing-service). Nhờ đó có thể xem chi tiết hóa đơn mà không phải gọi Order Service, kể cả khi Order Service ngừng hoạt động (giả định xác thực và Billing vẫn hoạt động). Đây là sao chép có chủ đích, không phải đồng sở hữu dữ liệu Order.

Ví dụ: 2 cà phê sữa × 30.000 + 1 trà đào × 35.000 = 95.000 VND. Invoice lưu hai snapshot và tổng tiền. Thiết kế DB hiện tại lưu snapshot bằng JSONB trong invoices; xem docs/db-design/database_schema.md. ID kỹ thuật của dòng lưu trữ, nếu có, không biến Value Object thành Entity nghiệp vụ.

Money của Billing độc lập với Money của Order; không cần thư viện Domain dùng chung.

### 6.3. Điều phối thanh toán và idempotency cơ bản

Checkout là Application Use Case gọi REST đồng bộ, không thêm một đối tượng/bảng lưu tiến độ. `IInvoiceRepository`: findById, findByOrderId, findByCheckoutId, findByDate, save. UNIQUE(order_id) ngăn hai invoice/order; UNIQUE(checkout_id) nhận diện retry. Nhánh replay so orderId/staffId/paymentMethod/totalAmount rồi trả invoice, không kiểm tra lại version preview cũ và không thực hiện tiếp mark-paid/release.

Order dùng ID ổn định trong create request và lưu orders.id; retry so tableId/staffId, trả đơn hiện tại trước khi gọi occupy, không tái tạo PAID/CANCELLED. Không lưu payload request riêng. Tổng tiền invoice phải khớp snapshot, invoice bất biến, không thu lần hai hoặc rollback sau commit. Nếu Order/Table lỗi sau ghi invoice hoặc process crash, có thể cần đối soát thủ công; không tự phục hồi sau restart.

Doanh thu giữ JSON integer; repository đọc tổng chính xác và Application kiểm tra overflow trước chuyển sang number, trả 500 REVENUE_OVERFLOW khi vượt giới hạn. Không thêm Entity hay bảng doanh thu.

## 7. Tổng hợp

| Service | Entity | Value Object | Repository nghiệp vụ |
|---|---|---|---|
| User | User | — | IUserRepository |
| Menu | Product | — | IProductRepository |
| Table | Table | — | ITableRepository |
| Order | Order, OrderItem | Money | IOrderRepository |
| Billing | Invoice | Money, InvoiceItemSnapshot | IInvoiceRepository |

Tổng: 6 Entity, 3 Value Object tính theo Context, 5 Repository nghiệp vụ.

## 8. Liên hệ Clean Architecture và State Pattern

Không sử dụng Domain BaseEntity. BaseOrmEntity/AuditableOrmEntity chỉ ở Infrastructure khi cần, riêng từng service; không có shared base class xuyên service.

Controller → Use Case → Domain Model → lưu qua Repository interface; adapter Infrastructure thực thi lưu trữ. Đây là luồng thực thi, không phải hướng phụ thuộc mã nguồn. Domain không import NestJS, TypeORM hay HTTP client. Use Case điều phối gọi các service ngoài thông qua interface/port. State Pattern nằm trong Order Domain; quyền truy cập được kiểm tra ở Application/Presentation.

## 9. Câu hỏi bảo vệ

- Vì sao OrderItem là Entity? Cần định danh dòng món để sửa/xóa chính xác.
- Vì sao Money và InvoiceItemSnapshot là Value Object? Ý nghĩa nằm ở giá trị, không cần danh tính nghiệp vụ riêng.
- Vì sao không có OrderItemRepository? Order Root kiểm soát bất biến toàn đơn.
- Vì sao Table không thuộc Order Aggregate? Khác Context và vòng đời, chỉ tham chiếu ID qua API.
- Vì sao không áp dụng Tactical DDD đầy đủ? Nghiệp vụ nhỏ, tập trung mô hình giàu hành vi ở Order, tránh overengineering.

## 10. Tài liệu tham khảo

- Microsoft Azure Architecture Center, [Use tactical DDD to design microservices](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd).
- Martin Fowler, [DDD Aggregate](https://martinfowler.com/bliki/DDD_Aggregate.html).
- Martin Fowler, [Value Object](https://martinfowler.com/bliki/ValueObject.html).
- Microsoft Learn, [Design a microservice domain model](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model).
- Microsoft Learn, [Design a DDD-oriented microservice](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice).

Các nguồn cung cấp cơ sở lý thuyết; mô hình cụ thể của CSMS là quyết định thiết kế của nhóm.
