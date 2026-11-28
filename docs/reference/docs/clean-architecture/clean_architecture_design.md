# CSMS — Clean Architecture Design

## 1. Mục tiêu và phạm vi

Áp dụng Clean Architecture bên trong từng microservice User, Menu, Table, Order, Billing; Microservices vẫn là kiến trúc tổng thể. Mục tiêu: nghiệp vụ độc lập với framework, database và HTTP; dễ kiểm thử, bảo trì; phù hợp nhóm 5 người trong 7 ngày. Không yêu cầu CQRS, MediatR hoặc Generic Repository; không sử dụng Domain BaseEntity. NestJS/TypeScript là stack minh họa; hạ tầng persistence đã thống nhất dùng Neon Cloud PostgreSQL với 5 Projects độc lập và TypeORM Migration.

Infrastructure của mỗi service đọc `DATABASE_URL` riêng cho database sở hữu, kết nối Neon bằng TLS và đặt `synchronize: false`; không bật `synchronize: true`. Migration nằm trong Infrastructure và chỉ tác động database của service đó. Không commit Connection String hoặc thông tin xác thực lên Git. Domain/Application, repository contracts và cơ chế Data Consistency giữ nguyên; tên Postgres...Repository vẫn phù hợp vì Neon cung cấp PostgreSQL. Docker Compose mặc định chỉ chạy Frontend, Nginx và 5 microservice (7 containers); PostgreSQL Docker chỉ dự phòng khi phát triển/demo offline.

Tham chiếu thiết kế trước: [Domain Models](../domain-model-design/domain_models.md), [Class Diagrams](../domain-model-design/class_diagrams.md), [Microservices Architecture](../microservices-design/microservices_architecture.md), [Data Consistency](../microservices-design/data_consistency.md).

Mỗi backend ở một repository riêng thuộc DUT-KTPM. infrastructure quản lý tài liệu chung và API Contract/OpenAPI chính thức tại docs/api-doc/; không import source xuyên repo. Xem [Project Structure](project_structure.md) về Polyrepo và phạm vi tài liệu Codex.

## 2. Các tầng và trách nhiệm

Mô hình gốc của Robert C. Martin gồm Entities, Use Cases, Interface Adapters, Frameworks & Drivers [1]. CSMS sử dụng cách tổ chức thư mục thực tế sau, không ánh xạ cứng nhắc từng vòng:

| Tầng | Trách nhiệm | Ví dụ Order Service |
|---|---|---|
| Domain | Entities, value objects, aggregates, states, enums, repository interfaces, domain errors | Order, OrderItem, Money, OrderState, IOrderRepository |
| Application | Use cases, input/output DTOs độc lập HTTP, gateway interfaces | AddOrderItemUseCase, IMenuGateway, ITableGateway |
| Infrastructure | ORM entities, mappers, repository implementations, HTTP gateways, external service DTOs, migrations, cấu hình | PostgresOrderRepository, OrderOrmEntity, OrderMapper, HttpMenuGateway |
| Presentation | Controllers, request/response DTOs, internal API DTOs, guards, decorators, exception filters | OrderController, InternalOrderController, guards, filters |
| Composition Root (ngoài bốn tầng) | Khởi tạo và nối các dependency cụ thể | app.module.ts, main.ts |

Presentation là adapter backend, không phải React frontend. Domain quyết định nghiệp vụ được phép làm gì; Application quyết định các bước thực hiện; Infrastructure hiện thực các thao tác kỹ thuật; Presentation chuyển đổi giao tiếp với client.

### Vị trí file và ranh giới DTO

Cấu trúc chi tiết tại [Project Structure](project_structure.md). Domain dùng `domain/entities`, `value-objects`, `states`, `enums`, `repositories`, `errors`. Application dùng `application/use-cases`, `dto` (input/output), `ports` (gateway interfaces). Infrastructure dùng `persistence/entities`, `mappers`, `repositories`, `migrations`, `gateways`, `external-dtos`. Presentation dùng `controllers`, `dto/requests`, `dto/responses`, `dto/internal`, `guards`, `decorators`, `filters`.

Internal API DTO mô tả endpoint **service đang cung cấp**, nên thuộc Presentation. DTO wire của **service khác được gọi** thuộc Infrastructure/external-dtos; HTTP gateway chuyển nó thành input/output thuần của Application. Không import DTO của service khác hoặc đưa HTTP response envelope vào Domain/Application. Schema trong OpenAPI là hợp đồng wire, không phải class Domain hoặc thư viện DTO dùng chung. Controller map request DTO → input, output → response DTO; Exception Filter map DomainError → HTTP theo contract.

Không có Domain BaseEntity, kể cả class chỉ chứa id/timestamps. `BaseOrmEntity` và `AuditableOrmEntity` chỉ được dùng trong `src/infrastructure/persistence/entities/` khi cần, riêng từng service, không Active Record và không chia sẻ giữa repo. Mỗi Domain Entity khai báo danh tính của chính nó. Các sơ đồ kế thừa ORM ở DB Design là ví dụ có thể áp dụng, không bắt buộc thêm base class.

### Phân bổ quy tắc

| Quy tắc hoặc công việc | Nơi xử lý |
|---|---|
| Đơn chỉ chỉnh sửa khi OPEN và không khóa checkout | Domain Order; persistence bảo vệ cập nhật đồng thời |
| Số lượng nguyên dương, tính subtotal, tổng tiền | Domain |
| Xác nhận món còn bán, lấy giá hiện tại | Application gọi IMenuGateway, Infrastructure thực hiện HTTP |
| Username duy nhất, một invoice/order | Application kiểm tra khi phù hợp; DB constraint bảo vệ đồng thời |
| Chiếm/giải phóng bàn đúng Order ID | Domain Table + atomic persistence |
| Điều phối REST thanh toán, idempotency cơ bản | Application + Infrastructure |
| Kiểm tra định dạng JSON, chuyển lỗi sang HTTP | Presentation |
| Kiểm tra quyền của actor | Guard và Application khi nghiệp vụ yêu cầu; không tin role do client gửi |

## 3. Dependency Rule

Theo [1], phụ thuộc mã nguồn chỉ hướng vào trong. Hướng gọi khi chạy không nhất thiết giống hướng import.

```mermaid
flowchart TD
  P[Presentation] --> A[Application]
  I[Infrastructure] --> A
  I --> D[Domain]
  A --> D
  P -. Optional domain types .-> D
  C[Composition Root] --> P
  C --> A
  C --> I
```

| Tầng nguồn | Domain | Application | Infrastructure | Presentation |
|---|---|---|---|---|
| Domain | Nội bộ | Không | Không | Không |
| Application | Có | Nội bộ | Không | Không |
| Infrastructure | Có | Có | Nội bộ | Không |
| Presentation | Có, hạn chế | Có | Không | Nội bộ |

Composition Root có thể import các tầng để cấu hình DI. Domain không import NestJS, TypeORM, Axios hoặc HTTP DTO. Application không import adapter cụ thể hoặc ORM. Presentation không gọi trực tiếp repository implementation. Các guard dùng application port/use case thích hợp để kiểm tra tài khoản và token.

## 4. Dependency Inversion và Dependency Injection

DIP: module cấp cao và implementation cấp thấp phụ thuộc abstraction; DI: cung cấp dependency từ bên ngoài. Repository interface đặt trong Domain theo quy ước dự án; gateway tới dịch vụ ngoài đặt trong Application ports. Đây là quyết định tổ chức, không phải vị trí bắt buộc trong mọi biến thể Clean Architecture.

```mermaid
classDiagram
  class IOrderRepository {
    <<interface>>
    +findById(id)
    +save(order)
  }
  class AddOrderItemUseCase
  class PostgresOrderRepository
  class InMemoryOrderRepository
  AddOrderItemUseCase ..> IOrderRepository : uses
  PostgresOrderRepository ..|> IOrderRepository : implements
  InMemoryOrderRepository ..|> IOrderRepository : implements
```

Ví dụ contract và use case (TypeScript minh họa, không phải code hoàn chỉnh):

```ts
interface IOrderRepository {
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
}
interface IMenuGateway {
  getProduct(id: string): Promise<ProductInfo | null>;
}
class AddOrderItemUseCase {
  constructor(private readonly orders: IOrderRepository,
              private readonly menu: IMenuGateway) {}
  async execute(input: AddOrderItemInput) {
    const order = await this.orders.findById(input.orderId);
    if (!order) throw new Error('ORDER_NOT_FOUND');
    const product = await this.menu.getProduct(input.productId);
    if (!product || product.status !== 'AVAILABLE') {
      throw new Error('PRODUCT_UNAVAILABLE');
    }
    order.addItem(product.id, product.name,
                  new Money(product.sellingPrice), input.quantity);
    await this.orders.save(order);
  }
}
```

Trong implementation, repository phải bảo vệ version/checkout lock và lưu toàn Aggregate bằng transaction. Adapter HTTP phải xác thực nội bộ, kiểm tra response, xử lý timeout và chuyển lỗi phù hợp; không retry mù. Use case thực tế cần kiểm tra actor và trả output DTO, không trả ORM entity.

DI thủ công: `new AddOrderItemUseCase(repository, menuGateway)`. Với NestJS, interface TypeScript bị xóa khi chạy nên dùng injection token và provider factory tại composition root [4]. Ví dụ wiring:

```ts
// app.module.ts — minh họa; các adapter và dependency của chúng phải được đăng ký
const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY');
const MENU_GATEWAY = Symbol('MENU_GATEWAY');
const providers = [
  { provide: ORDER_REPOSITORY, useExisting: PostgresOrderRepository },
  { provide: MENU_GATEWAY, useExisting: HttpMenuGateway },
  { provide: AddOrderItemUseCase,
    inject: [ORDER_REPOSITORY, MENU_GATEWAY],
    useFactory: (orders: IOrderRepository, menu: IMenuGateway) =>
      new AddOrderItemUseCase(orders, menu) },
];
```

Domain/Application không cần decorator NestJS. Tests có thể cung cấp fake/in-memory adapter qua cùng interface.

## 5. Domain Entity và ORM Entity

Domain Entity `Order` chứa hành vi nghiệp vụ, không có decorator ORM. `OrderOrmEntity` và `OrderItemOrmEntity` mô tả lưu trữ, nằm trong Infrastructure. Mapper chuyển đổi hai chiều, phục hồi đúng ID, version, snapshot giá, trạng thái và checkout lock; không phát sinh ID mới hoặc chạy lại hành vi tạo đơn khi hydrate dữ liệu. State object được phục hồi từ enum đã lưu theo docs/state-pattern-design/. Không lưu trực tiếp instance của State vào DB.

```mermaid
flowchart LR
  D[Domain Order] <-->|Map| M[OrderMapper]
  M <-->|Map| E[OrderOrmEntity]
  R[TypeORM Repository / EntityManager] --> E
  R -->|TLS| DB[(Neon neondb / order-service)]
```

Chọn tách Domain Entity/ORM Entity cho cả năm service, nhưng mapper đơn giản, không tạo mapping framework. Chi phí là thêm code và test ánh xạ; lợi ích là Domain không phụ thuộc schema/framework.

## 6. Thành phần theo service

| Service | Domain | Application (tiêu biểu) | Infrastructure | Presentation |
|---|---|---|---|---|
| User | User, Role, AccountStatus, IUserRepository | Login, Logout, Create/Update/LockUser; IPasswordHasher, ITokenProvider | PostgresUserRepository, BcryptPasswordHasher, JwtTokenProvider | AuthController, UserController |
| Menu | Product, ProductCategory (DRINK/CAKE/SNACK), ProductStatus, IProductRepository | Create/UpdateProduct, ChangeProductStatus | PostgresProductRepository, ProductMapper | ProductController, InternalProductController |
| Table | Table, TableStatus, ITableRepository | Create/UpdateTable, Activate/DeactivateTable, Occupy/ReleaseTable | PostgresTableRepository, atomic updates | TableController, InternalTableController |
| Order | Order, OrderItem, Money, OrderState, IOrderRepository | CreateOrder, Add/Update/RemoveItem, CancelOrder, Prepare/AbortCheckout, MarkOrderPaid, query use cases | PostgresOrderRepository, HttpMenuGateway, HttpTableGateway | OrderController, InternalOrderController |
| Billing | Invoice, Money, InvoiceItemSnapshot, PaymentMethod, IInvoiceRepository | PreviewCheckout, Checkout, GetInvoice, GetDailyRevenue | PostgresInvoiceRepository, HttpOrderGateway, HttpTableGateway | BillingController, InvoiceController |

Danh sách trên là thành phần tiêu biểu, không thay thế đầy đủ FR/UC. Các service bảo vệ endpoint cần adapter/port xác thực thích hợp. Checkout Use Case chỉ điều phối REST đồng bộ; không có model lưu tiến độ hoặc tự tiếp tục sau restart. Trạng thái nghiệp vụ Order vẫn chỉ OPEN/PAID/CANCELLED.

## 7. Sequence Diagram — UC-O02 thêm món

```mermaid
sequenceDiagram
  actor Staff
  participant C as OrderController
  participant U as AddOrderItemUseCase
  participant R as PostgresOrderRepository
  participant G as HttpMenuGateway
  participant M as Menu Service
  participant O as Order Aggregate
  participant DB as neondb (order-service)
  Staff->>C: Request + token
  C->>C: Validate input / authorization
  C->>U: execute(input)
  U->>R: findById(orderId)
  R->>DB: Read aggregate
  DB-->>R: Data
  R-->>U: Order
  U->>G: getProduct(productId)
  G->>M: Internal REST API
  M-->>G: Product data
  G-->>U: Product info
  U->>U: Verify product availability
  U->>O: addItem(product info, quantity)
  O->>O: Check domain rules
  U->>R: save(order)
  R->>DB: Local transaction / version check
  DB-->>R: Result
  R-->>U: Result
  U-->>C: Output model
  C-->>Staff: HTTP response
```

Sơ đồ happy path; xử lý lỗi và concurrency theo Data Consistency. Repository/Gateway cụ thể xuất hiện ở runtime nhưng Use Case chỉ import interface. Không giữ transaction DB mở qua HTTP.

Idempotency tạo Order dựa orders.id ổn định; thanh toán dựa invoices.checkout_id UNIQUE và UNIQUE(order_id). Billing không lưu request hoặc trạng thái thực thi riêng; error.details chỉ mô tả kết quả đã biết của request lỗi. Doanh thu giữ JSON integer, kiểm tra tổng chính xác trước Number conversion; overflow được map thành 500 REVENUE_OVERFLOW tại Presentation. Không tự phục hồi sau crash; partial failure/delayed request có thể cần đối soát thủ công.

## 8. Kiểm thử và tiêu chí nghiệm thu

| Loại | Mục tiêu |
|---|---|
| Domain unit | Money hợp lệ; đơn PAID/CANCELLED không sửa; đơn rỗng không checkout; Table OCCUPIED không deactivate; invoice bất biến |
| Application unit | Dùng fake repository/gateway; kiểm tra điều phối, sản phẩm ngừng bán, lỗi từ adapter |
| Integration | Mapper round-trip; transaction; unique constraints; atomic occupy/release; optimistic locking; auth adapter |
| E2E | Tạo đơn đồng thời, checkout lặp, lỗi một phần được thông báo để đối soát thủ công, phân quyền hai role |

Không cần Docker/DB thật cho Domain unit test. Không dùng unit test để khẳng định đã xử lý đầy đủ distributed consistency. Không công bố test pass nếu chưa thực chạy.

## 9. Câu hỏi bảo vệ

- **Clean Architecture khác Microservices?** Một bên tổ chức bên trong ứng dụng, một bên tổ chức dịch vụ phân tán toàn hệ thống.
- **DIP khác DI?** DIP là nguyên lý hướng phụ thuộc; DI là kỹ thuật cung cấp dependency.
- **Tại sao tách Domain và Application?** Domain bảo vệ quy tắc, Application điều phối quy trình.
- **Đổi database thì sao?** Chủ yếu sửa Infrastructure/config nếu adapter mới vẫn đáp ứng contract và tính nhất quán.
- **Có Controller tức là MVC?** Không. MVC và Clean Architecture không loại trừ nhau; Controller ở đây là HTTP adapter.
- **Nhược điểm?** Nhiều file, abstraction, mapping; giới hạn ở mức cần thiết.

## 10. Tài liệu tham khảo

1. Robert C. Martin, *The Clean Architecture*, 2012: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html — Dependency Rule, bốn vòng.
2. Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, 2017, Pearson. Trích đoạn Dependency Rule: https://www.informit.com/articles/article.aspx?p=2832399
3. Microsoft Learn, *Common web application architectures*: https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures — application core, infrastructure, dependency inversion.
4. NestJS, *Custom providers*: https://docs.nestjs.com/fundamentals/custom-providers — DI token, factory providers.

Các nguồn cung cấp cơ sở lý thuyết; cấu trúc bốn thư mục, tên class và stack là lựa chọn thiết kế CSMS. Sơ đồ Mermaid chưa render; code chỉ minh họa, chưa triển khai/kiểm thử.
