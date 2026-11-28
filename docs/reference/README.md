# CSMS — infrastructure

Repository **DUT-KTPM/infrastructure** quản lý tài liệu thiết kế chung, API Contract/OpenAPI chính thức, Nginx Gateway và Docker Compose cho Coffee Shop Management System. Source của Frontend và năm microservice thuộc sáu repository độc lập, clone ngang hàng với infrastructure trong CSMS-workspace.

| Repository thuộc DUT-KTPM | Quyền sở hữu |
|---|---|
| infrastructure | docs/, API Contract/OpenAPI, Gateway, Compose, tài liệu tích hợp |
| user-service | User, xác thực/phân quyền, neondb (user-service) |
| menu-service | Product, category cố định DRINK/CAKE/SNACK, neondb (menu-service) |
| table-service | Table, ownership occupy/release, neondb (table-service) |
| order-service | Order Aggregate, State Pattern, neondb (order-service) |
| billing-service | Invoice, điều phối checkout, neondb (billing-service) |
| frontend | Giao diện React, gọi public Gateway |

Đọc [AGENTS.md](AGENTS.md) và [Project Structure](docs/clean-architecture/project_structure.md) trước khi làm việc. Mỗi backend đã có AGENTS.md riêng và bộ tài liệu liên quan đọc được trong workspace, theo ma trận ở Project Structure. Tài liệu chính thức thuộc repository này; snapshot tại repo khác phải ghi commit nguồn và được đồng bộ khi contract đổi.

- Kiến trúc: [Microservices](docs/microservices-design/microservices_architecture.md), [Deployment](docs/microservices-design/deployment_design.md), [Data Consistency](docs/microservices-design/data_consistency.md).
- Yêu cầu: [Tổng quan](docs/requirements/tongquan.md), [FR](docs/requirements/functional_requirements.md), [BR](docs/requirements/business_rules.md), [Use Cases](docs/use_cases/use_case_list.md).
- Thiết kế: [DDD](docs/strategic_ddd/domain_analysis.md), [Domain Models](docs/domain-model-design/domain_models.md), [Clean Architecture](docs/clean-architecture/clean_architecture_design.md), [State Pattern](docs/state-pattern-design/state_pattern_design.md), [Database](docs/db-design/database_overview.md).
- Giao tiếp chính thức: [API Contract và OpenAPI](docs/api-doc/README.md).
- Kết quả rà soát: [architecture_review.md](docs/architecture_review.md).

Quyết định cuối cùng: Polyrepo đúng 7 repositories; 5 Neon Projects độc lập, DATABASE_URL riêng qua TLS, TypeORM Migration, synchronize: false. Compose mặc định 7 containers: Frontend, Nginx và 5 service; PostgreSQL Docker chỉ dự phòng phát triển/demo offline. Chỉ có DRINK/CAKE/SNACK, không Category Entity/Repository/CRUD. Không Domain BaseEntity; BaseOrmEntity/AuditableOrmEntity chỉ Infrastructure khi cần, riêng từng service. Không commit Connection String hoặc thông tin xác thực.

Chạy Compose sau này từ infrastructure; build contexts trỏ tới ../user-service, ../menu-service, ../table-service, ../order-service, ../billing-service và ../frontend. Chưa có Compose/Nginx config/frontend; các backend hiện chỉ có bộ khung kỹ thuật và Dockerfile riêng; tài liệu không khẳng định migration/kết nối Neon đã được kiểm thử. DDL trong docs/db-design/database_schema.sql là tài liệu tham chiếu đã có, không phải migration đã triển khai.

Các quyết định tinh gọn cuối cùng và giới hạn MVP tại [API Contract README](docs/api-doc/README.md): chỉ 6 bảng, synchronous REST, idempotency cơ bản; không lưu tiến độ hoặc tự phục hồi sau crash. Lỗi một phần/request trễ có thể cần đối soát thủ công. Invoice có checkout_id UNIQUE và order_id UNIQUE; sau invoice commit không thu tiền lần nữa hoặc tự rollback. Doanh thu JSON integer, overflow trả 500 REVENUE_OVERFLOW. JWT RS256 30 phút, client-side logout, password tối thiểu 8 ký tự và pagination 1/20/max100 đã chốt.

## Project Initialization — 28/11/2026

Repository GitHub là DUT-KTPM/infrastructure; thư mục clone local là infrastructure. Năm service được khởi tạo bộ khung NestJS riêng, có AGENTS.md và bản sao tài liệu tại docs/reference/; frontend, Gateway và Compose vẫn chưa khởi tạo. Các cây Domain/Use Case/ORM/State trong tài liệu là thiết kế cho bước sau, chưa phải code đã tồn tại.

Mỗi Neon Project riêng sử dụng database mặc định neondb. DATABASE_URL dùng cho runtime; DIRECT_DATABASE_URL dùng endpoint direct cho migration tương lai trên cùng project. Không chứa secret trong ví dụ/Git. PostgreSQL offline vẫn cần database/role riêng theo service; tên database local có thể phân biệt vì chung server, không làm thay đổi quy ước neondb trên Neon.

Health scaffold chạy với DATABASE_ENABLED=false, không cần DB. GET /health chỉ kiểm tra tiến trình HTTP; kiểm tra DB readiness trong mục triển khai đầy đủ là công việc sau. Chưa có schema/migration ứng dụng, nghiệp vụ, Gateway hoặc Compose được triển khai trong bước này.
