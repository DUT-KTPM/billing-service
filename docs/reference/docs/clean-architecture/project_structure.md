# CSMS — Project Structure & Coding Conventions

## 1. Polyrepo và quyền sở hữu

GitHub Organization **DUT-KTPM** gồm đúng 7 repositories: `infrastructure`, `user-service`, `menu-service`, `table-service`, `order-service`, `billing-service`, `frontend`. Các repository clone ngang hàng trong `CSMS-workspace`; không lồng service vào infrastructure/services và không dùng package workspace để import source xuyên repository. Tên thư mục workspace có thể khác trên máy hiện tại.

```text
CSMS-workspace/                       # thư mục chứa các clone, không phải repository thứ 8
├── infrastructure/                   # DUT-KTPM/infrastructure
│   ├── AGENTS.md
│   ├── README.md
│   ├── docs/                         # nguồn tài liệu chung chính thức
│   │   ├── requirements/
│   │   ├── use_cases/
│   │   ├── strategic_ddd/
│   │   ├── microservices-design/
│   │   ├── domain-model-design/
│   │   ├── clean-architecture/
│   │   ├── state-pattern-design/
│   │   ├── db-design/
│   │   └── api-doc/           # Markdown + openapi/*.openapi.yaml
│   ├── gateway/nginx.conf            # dự kiến, chưa tạo
│   ├── compose.yaml                  # dự kiến: 7 containers với Neon
│   ├── compose.offline.yaml          # dự kiến: bật PostgreSQL dự phòng
│   ├── database/offline/init.sql     # dự kiến: chỉ bootstrap DB/role local
│   └── .env.example                  # dự kiến: placeholder, không có secret
├── user-service/                     # DUT-KTPM/user-service
├── menu-service/                     # DUT-KTPM/menu-service
├── table-service/                    # DUT-KTPM/table-service
├── order-service/                    # DUT-KTPM/order-service
├── billing-service/                  # DUT-KTPM/billing-service
└── frontend/                         # DUT-KTPM/frontend
```

Cây trên mô tả cấu trúc cuối cùng. Năm backend đã có AGENTS.md, README.md, package/lockfile, tests và cấu hình build riêng ở giai đoạn Project Initialization; frontend và các file hạ tầng dự kiến vẫn chưa tạo.

- **infrastructure** sở hữu tài liệu chung, API Contract/OpenAPI chính thức tại `docs/api-doc/`, Nginx và Docker Compose. Chạy Compose từ infrastructure; build context dự kiến là `../user-service`, `../menu-service`, `../table-service`, `../order-service`, `../billing-service`, `../frontend`. Mọi clone phải sẵn sàng trước khi build; mỗi service vẫn build/deploy độc lập.
- **5 service repositories** sở hữu Domain/Application/Infrastructure/Presentation, migration và database riêng. **frontend** sở hữu React UI, gọi Gateway; không nhận database secret.
- Mỗi service đọc `DATABASE_URL` riêng qua Infrastructure, kết nối đúng Neon Project/database sở hữu bằng TLS. Dùng TypeORM Migration, `synchronize: false`; không bật `synchronize: true`. Không commit Connection String, credentials hoặc .env thật. PostgreSQL Docker chỉ dự phòng phát triển/demo offline, không thuộc 7 containers mặc định.
- Không chia sẻ Domain BaseEntity, ORM base, Domain Model hay repository implementation giữa các repository. Không dùng Domain BaseEntity. BaseOrmEntity/AuditableOrmEntity chỉ thuộc Infrastructure khi cần, tự quản lý trong từng service.

### Tài liệu và AGENTS trong workspace

Mỗi repository có AGENTS.md riêng ở root của repository đó; hướng dẫn trong infrastructure không tự được áp dụng cho các sibling repositories. AGENTS của từng repo phải dẫn tới bộ tài liệu liên quan có thể đọc trong workspace: ưu tiên clone infrastructure cùng cấp và mở `../infrastructure/docs/` trong phạm vi Codex được cấp quyền. Nếu môi trường chỉ mở một repo, cung cấp bản snapshot tài liệu liên quan trong `docs/reference/` của repo đó, kèm commit nguồn infrastructure; snapshot không phải nguồn chính thức thứ hai. Không chỉ đặt đường dẫn hoặc URL mà Codex không thể đọc.

| Repository | Tài liệu bắt buộc có thể đọc |
|---|---|
| infrastructure | Toàn bộ docs/, 5 OpenAPI, kiến trúc/deployment/data consistency và quy tắc toàn dự án |
| user-service | BR/FR/UC User, Domain User, Clean Architecture, DB User, api_conventions và user.openapi.yaml |
| menu-service | BR/FR/UC Menu, ProductCategory, Domain Menu, DB Menu, api_conventions và menu.openapi.yaml |
| table-service | BR/FR/UC Table, Domain Table, atomic ownership/release, DB Table, table.openapi.yaml |
| order-service | BR/FR/UC Order, Domain/State Pattern, data consistency, DB Order, Order/Menu/Table/User API contracts |
| billing-service | BR/FR/UC Billing, Invoice/Checkout Use Case, data consistency, DB Billing, Billing/Order/Table/User contracts |
| frontend | Quyền Manager/Staff, FR/UC, public schemas/endpoints của 5 API, error/idempotency/retry conventions; không dùng internal API |

Tất cả repo ứng dụng còn cần quy tắc chung Clean Architecture (backend), security, nguồn tài liệu và commit contract đang dùng. Khi contract đổi, phối hợp provider/consumer, cập nhật Markdown/OpenAPI ở infrastructure trong cùng thay đổi logic đã được thống nhất, sau đó cập nhật snapshot/commit tham chiếu tại các repo liên quan. Không tạo package Domain dùng chung hoặc sửa contract độc lập ở bản sao.

Phạm vi MVP: đúng 6 bảng, không lưu tiến độ xử lý hoặc có tác vụ tự tiếp tục sau crash. Giữ local transaction, Optimistic Locking, checkout lock, atomic update, partial unique OPEN/table và UNIQUE invoice theo order_id/checkout_id. Không bổ sung thư mục/background service cho phục hồi.

## 2. Template cho từng service

```text
service-name/
├── AGENTS.md
├── README.md
├── docs/reference/             # snapshot nếu không đọc được infrastructure
├── src/
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/       # nếu cần
│   │   ├── enums/
│   │   ├── states/             # chỉ khi có nghiệp vụ, Order State Pattern
│   │   ├── errors/             # DomainError thuần TypeScript
│   │   └── repositories/       # interfaces
│   ├── application/
│   │   ├── use-cases/
│   │   ├── dto/                # input/output độc lập HTTP
│   │   └── ports/              # outbound contracts
│   ├── infrastructure/
│   │   ├── persistence/
│   │   │   ├── entities/       # ORM; base ORM chỉ ở đây khi cần
│   │   │   ├── mappers/
│   │   │   ├── repositories/   # implementations
│   │   │   └── migrations/
│   │   ├── gateways/           # HTTP implementations
│   │   ├── external-dtos/      # wire DTO nhận/gửi tới service ngoài
│   │   └── config/
│   ├── presentation/
│   │   ├── controllers/
│   │   ├── dto/
│   │   │   ├── requests/       # public request DTOs
│   │   │   ├── responses/      # public response DTOs
│   │   │   └── internal/       # DTO API nội bộ do service cung cấp
│   │   ├── guards/
│   │   ├── decorators/
│   │   └── filters/
│   ├── app.module.ts           # Composition Root
│   └── main.ts                 # Bootstrap
├── test/                     # unit/, integration/, e2e/
├── Dockerfile
├── package.json
└── tsconfig.json
```

Domain không phụ thuộc framework. Application không import Infrastructure/Presentation. Infrastructure implement contract ở Domain/Application. Presentation gọi Application. Composition Root đăng ký adapter, token, factory. Có thể đặt unit test cạnh source hoặc test/ theo quy ước thống nhất của nhóm.

## 3. Order Service — cấu trúc tham chiếu

```text
order-service/src/
├── domain/
│   ├── entities/order.ts
│   ├── entities/order-item.ts
│   ├── value-objects/money.ts
│   ├── enums/order-status.ts
│   ├── errors/
│   ├── repositories/order.repository.interface.ts
│   └── states/
│       ├── order-state.interface.ts
│       ├── open.state.ts
│       ├── paid.state.ts
│       └── cancelled.state.ts
├── application/
│   ├── use-cases/
│   │   ├── create-order.use-case.ts
│   │   ├── add-order-item.use-case.ts
│   │   ├── update-order-item.use-case.ts
│   │   ├── remove-order-item.use-case.ts
│   │   ├── cancel-order.use-case.ts
│   │   ├── prepare-checkout.use-case.ts
│   │   ├── abort-checkout.use-case.ts
│   │   └── mark-order-paid.use-case.ts
│   ├── ports/
│   │   ├── menu.gateway.interface.ts
│   │   └── table.gateway.interface.ts
│   └── dto/                  # use case input/output
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/order.orm-entity.ts
│   │   ├── entities/order-item.orm-entity.ts
│   │   ├── mappers/order.mapper.ts
│   │   ├── repositories/postgres-order.repository.ts
│   │   └── migrations/
│   ├── gateways/
│   │   ├── http-menu.gateway.ts
│   │   └── http-table.gateway.ts
│   ├── external-dtos/
│   └── config/
├── presentation/
│   ├── controllers/order.controller.ts
│   ├── controllers/internal-order.controller.ts
│   ├── dto/requests/add-order-item-request.dto.ts
│   ├── dto/requests/create-order-request.dto.ts
│   ├── dto/responses/
│   ├── dto/internal/
│   ├── decorators/
│   ├── guards/
│   └── filters/
├── app.module.ts
└── main.ts
```

Danh sách minh họa; bổ sung query use cases, auth ports/adapters, local transaction và idempotency cơ bản theo FR/UC và thiết kế nhất quán đã chốt. Không tạo OrderItemRepository cho thao tác nghiệp vụ độc lập. State Pattern theo docs/state-pattern-design/; API chính thức theo docs/api-doc/ của infrastructure.

## 4. Các service còn lại

| Service | Domain files chính | Use Cases tiêu biểu | Persistence / adapters | Controllers |
|---|---|---|---|---|
| User | user.ts, role.ts, account-status.ts, user.repository.interface.ts | login, logout, create-user, update-user, lock/unlock-user, list-users | user.orm-entity.ts, user.mapper.ts, postgres-user.repository.ts, bcrypt-password-hasher.ts, jwt-token-provider.ts | auth, user |
| Menu | product.ts, product-category.ts (enum DRINK/CAKE/SNACK), product-status.ts, product.repository.interface.ts | list/search, create/update-product, change-product-status | product ORM entity, mapper, repository | product, internal-product |
| Table | table.ts, table-status.ts, table.repository.interface.ts | list, create/update, activate/deactivate, occupy/release | table.orm-entity.ts, table.mapper.ts, postgres-table.repository.ts | table, internal-table |
| Billing | invoice.ts, money.ts, invoice-item-snapshot.ts, payment-method.ts, invoice.repository.interface.ts | preview-checkout, checkout, get/list-invoice, get-daily-revenue | invoice ORM/mapper/repository, HTTP Order/Table gateways | billing, invoice |

Mỗi service giữ domain riêng. Money của Order và Billing không cần thư viện domain dùng chung. Không import source nghiệp vụ từ service khác. Adapter xác thực/phân quyền được bổ sung cho các service có endpoint bảo vệ.

## 5. Quy ước đặt tên

| Thành phần | Quy ước | Ví dụ |
|---|---|---|
| File/thư mục | kebab-case | add-order-item.use-case.ts |
| Class/interface | PascalCase; interface theo quy ước I... đã dùng | Order, IOrderRepository |
| Biến/phương thức | camelCase | currentOrderId, markAsPaid() |
| Enum values | UPPER_SNAKE_CASE | BANK_TRANSFER |
| ORM class | hậu tố OrmEntity | OrderOrmEntity |
| Implementation | tên công nghệ + trách nhiệm | PostgresOrderRepository, HttpMenuGateway |
| HTTP DTO | hậu tố Dto | AddOrderItemDto |
| Application input/output | Input/Output | AddOrderItemInput |
| Neon database | neondb trong từng Project độc lập | neondb; phân biệt bằng endpoint Project và quyền riêng |

Dùng thuật ngữ trong [Ubiquitous Language](../strategic_ddd/ubiquitous_language.md). API URL, DTO và lỗi theo docs/api-doc/; schema tham chiếu theo docs/db-design/. Ví dụ code minh họa không thay thế hợp đồng chính thức.

## 6. Quy trình triển khai nhóm

1. Đọc AGENTS.md, FR/BR/NFR, UC và domain model liên quan.
2. Xác định phạm vi service và contract cần phối hợp; không sửa service khác nếu không cần.
3. Viết domain behavior và unit test; bổ sung application use case qua port.
4. Viết adapter persistence/HTTP, mapper, controller và wiring DI.
5. Chạy kiểm thử phù hợp, kiểm tra quyền, lỗi và concurrency; cập nhật tài liệu nếu quyết định thay đổi được duyệt.
6. PR nêu FR/UC liên quan, file thay đổi, test đã chạy, hạn chế và contract có ảnh hưởng. Không commit secrets hoặc .env thật.

## 7. Architecture Review Checklist

- [ ] Đúng repository và tài liệu/AGENTS đọc được; contract từ infrastructure/docs/api-doc/.
- [ ] Không có Domain BaseEntity hoặc Category Entity/Repository/CRUD; ProductCategory chỉ DRINK/CAKE/SNACK.
- [ ] External service DTO ở Infrastructure; internal API DTO do service cung cấp ở Presentation.
- [ ] Domain không import NestJS/TypeORM/Axios/HTTP DTO.
- [ ] Application không import Infrastructure hoặc Presentation.
- [ ] Không đặt SQL/HTTP client trực tiếp trong use case.
- [ ] Controller không chứa quy tắc nghiệp vụ cốt lõi.
- [ ] Service chỉ truy cập DB của mình; không có cross-service FK/join.
- [ ] Mỗi service dùng DATABASE_URL riêng, TLS khi kết nối Neon; không commit Connection String hoặc thông tin xác thực.
- [ ] TypeORM Migration chỉ chạy trên database sở hữu, synchronize: false; Compose mặc định đúng 7 containers.
- [ ] Mọi sửa OrderItem đi qua Order Aggregate Root.
- [ ] Repository implementation, ORM, mapper và HTTP gateway nằm trong Infrastructure.
- [ ] Không trả ORM Entity hoặc passwordHash ra API.
- [ ] DI cấu hình tại Composition Root.
- [ ] Không thêm pattern/interface không có nhu cầu.
- [ ] Phân quyền đúng Manager/Staff; internal endpoint không công khai qua Gateway.
- [ ] Kiểm soát đồng thời, idempotency cơ bản và đối soát thủ công khi lỗi theo data_consistency.md.
- [ ] Unit/integration/E2E phù hợp đã chạy hoặc ghi rõ chưa chạy.

## 8. Tham khảo

- Robert C. Martin, The Clean Architecture: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
- NestJS Custom Providers: https://docs.nestjs.com/fundamentals/custom-providers
- Xem thêm [Clean Architecture Design](clean_architecture_design.md).

## Project Initialization — 28/11/2026

Repository GitHub là DUT-KTPM/infrastructure; thư mục clone local là infrastructure. Năm service được khởi tạo bộ khung NestJS riêng, có AGENTS.md và bản sao tài liệu tại docs/reference/; frontend, Gateway và Compose vẫn chưa khởi tạo. Các cây Domain/Use Case/ORM/State trong tài liệu là thiết kế cho bước sau, chưa phải code đã tồn tại.

Mỗi Neon Project riêng sử dụng database mặc định neondb. DATABASE_URL dùng cho runtime; DIRECT_DATABASE_URL dùng endpoint direct cho migration tương lai trên cùng project. Không chứa secret trong ví dụ/Git. PostgreSQL offline vẫn cần database/role riêng theo service; tên database local có thể phân biệt vì chung server, không làm thay đổi quy ước neondb trên Neon.

Health scaffold chạy với DATABASE_ENABLED=false, không cần DB. GET /health chỉ kiểm tra tiến trình HTTP; kiểm tra DB readiness trong mục triển khai đầy đủ là công việc sau. Chưa có schema/migration ứng dụng, nghiệp vụ, Gateway hoặc Compose được triển khai trong bước này.
