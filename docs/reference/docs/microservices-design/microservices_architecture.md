# CSMS — Microservices Architecture

**Giai đoạn 4 — Microservices Design** | Thiết kế kiến trúc đã thống nhất cho đồ án 5 thành viên, 7 ngày; chưa triển khai hoặc kiểm thử.

## 1. Mục tiêu và phạm vi

Chuyển năm Bounded Context đã xác định trong Strategic DDD thành năm dịch vụ độc lập. Giữ nguyên hai vai trò Manager/Staff, trạng thái đơn OPEN/PAID/CANCELLED, trạng thái bàn AVAILABLE/OCCUPIED/INACTIVE; không quản lý tiến độ pha chế, kho, thanh toán trực tuyến hay nhiều chi nhánh. Không đặt mục tiêu hiệu năng ở giai đoạn này.

Microservices phân chia hệ thống theo năng lực nghiệp vụ, có khả năng triển khai độc lập, tính kết dính cao và giảm phụ thuộc vào triển khai nội bộ [1]. Với CSMS, ánh xạ một Bounded Context thành một service là lựa chọn của nhóm, không phải quy tắc chung của DDD.

## 2. Kiến trúc tổng thể

```mermaid
flowchart TD
    A[Manager / Staff] --> F[React Frontend]
    F --> G[Nginx API Gateway]
    G --> U[User Service :3001]
    G --> M[Menu Service :3002]
    G --> T[Table Service :3003]
    G --> O[Order Service :3004]
    G --> B[Billing Service :3005]
    subgraph NEON[Neon Cloud PostgreSQL - 5 Projects độc lập]
      UD[(Project User: neondb / user-service)]
      MD[(Project Menu: neondb / menu-service)]
      TD[(Project Table: neondb / table-service)]
      OD[(Project Order: neondb / order-service)]
      BD[(Project Billing: neondb / billing-service)]
    end
    U -->|DATABASE_URL / TLS| UD
    M -->|DATABASE_URL / TLS| MD
    T -->|DATABASE_URL / TLS| TD
    O -->|DATABASE_URL / TLS| OD
    B -->|DATABASE_URL / TLS| BD
```

Frontend, Gateway và Neon PostgreSQL là hạ tầng hỗ trợ, không tính vào năm microservice nghiệp vụ. Các liên kết REST nội bộ được trình bày trong `interservice_communication.md`. Docker Compose mặc định chạy Frontend, Nginx và năm microservice (7 containers); năm Neon Projects nằm ngoài Compose. Clean Architecture áp dụng bên trong mỗi service và State Pattern trong Domain của Order Service.

## 3. Trách nhiệm và ranh giới

| Service | Context / loại | Trách nhiệm | Dữ liệu sở hữu | UC | Phụ thuộc nghiệp vụ |
|---|---|---|---|---|---|
| user-service :3001 | User / Generic | Đăng nhập, đăng xuất, quản lý nhân viên, vai trò, khóa tài khoản | User, Role, AccountStatus | UC-U01–U06 | Không |
| menu-service :3002 | Menu / Supporting | Sản phẩm, category cố định DRINK/CAKE/SNACK, giá và trạng thái bán | Product, ProductCategory (enum) | UC-M01–M04 | Không |
| table-service :3003 | Table / Supporting | Quản lý bàn, chiếm dụng và giải phóng bàn theo Order ID | Table, TableStatus | UC-T01–T04 | Không |
| order-service :3004 | Order / Core | Tạo đơn, chỉnh sửa món, hủy, xác nhận PAID, lịch sử | Order, OrderItem, OrderStatus | UC-O01–O05 | Menu, Table |
| billing-service :3005 | Billing / Supporting | Điều phối thanh toán thủ công, hóa đơn, doanh thu | Invoice, PaymentMethod | UC-B01–B04 | Order, Table |

Các phụ thuộc xác thực vào User Service không nằm trong cột phụ thuộc nghiệp vụ. Table cung cấp `occupyTable(tableId, orderId)` và `releaseTable(tableId, orderId)`; Order tự bảo vệ quy tắc trạng thái. Billing không trực tiếp sửa đơn hoặc bàn.

## 4. Database per Service

Theo Database per Service [2], dữ liệu của service là riêng tư và service khác truy cập qua hợp đồng giao tiếp. CSMS chọn **5 Neon Projects độc lập**, mỗi project chứa database của đúng một service; không dùng chung một project chứa năm database.

| Service | Neon Project riêng | Database | Tài khoản ứng dụng riêng |
|---|---|---|---|
| User | Project User | neondb | user_app |
| Menu | Project Menu | neondb | menu_app |
| Table | Project Table | neondb | table_app |
| Order | Project Order | neondb | order_app |
| Billing | Project Billing | neondb | billing_app |

Tên project và role trong bảng là quy ước minh họa; database trong cả năm project đều tên `neondb`; nhãn service chỉ xác định project sở hữu. Mỗi service nhận biến môi trường `DATABASE_URL` riêng, trỏ đúng project/database của mình và kết nối qua TLS. Cùng tên biến trong các container không có nghĩa là cùng giá trị. Chỉ cấp thông tin xác thực của database sở hữu cho mỗi service; không dùng chung tài khoản đặc quyền.

Không JOIN, FK vật lý hay SQL/ORM trực tiếp xuyên database; tham chiếu bằng ID nghiệp vụ và API. Mỗi service quản lý **TypeORM Migration** riêng, chỉ tác động database của mình. Đặt `synchronize: false`, không bật `synchronize: true` ở bất kỳ môi trường nào. Local transaction, version check, checkout lock, idempotency cơ bản và compensation an toàn vẫn tuân theo `data_consistency.md`; không có transaction SQL chung cho năm project.

Không commit Connection String, `DATABASE_URL` thật hoặc thông tin xác thực lên Git và không ghi chúng vào log. Chỉ lưu placeholder trong tài liệu và `.env.example`; cấp cấu hình thật riêng khi chạy. Xem [Deployment Design](deployment_design.md) để biết yêu cầu TLS và vận hành.

PostgreSQL Docker chỉ là phương án dự phòng khi phát triển hoặc demo offline, được bật tường minh bằng cấu hình Compose riêng. Phương án này vẫn giữ năm database, quyền riêng, `DATABASE_URL` riêng và TypeORM Migration; không thuộc stack mặc định.

### Minh họa nguyên tắc giao tiếp dữ liệu

```mermaid
flowchart LR
    O[Order Service] -->|REST API| M[Menu Service]
    M -->|SQL / ORM qua TLS| DB[(Neon Project Menu: neondb / menu-service)]
    O -->|SQL / ORM qua TLS| OD[(Neon Project Order: neondb / order-service)]
```

Order không được truy cập neondb (menu-service) trực tiếp; tương tự cho cả năm service. Nếu Order tự chạy `SELECT name, price FROM products`, việc Menu đổi tên cột price có thể làm Order lỗi. Nếu dùng API, Menu có thể đổi cách lưu trữ nhưng giữ hợp đồng tương thích. Billing cũng không được UPDATE neondb (order-service) để chuyển PAID vì sẽ bỏ qua quy tắc nghiệp vụ và State Pattern của Order. Đây là Data Ownership, Data Encapsulation và Loose Coupling. REST không loại bỏ phụ thuộc lúc chạy: Menu lỗi có thể khiến việc thêm món thất bại.

Năm project tách biệt quyền sở hữu và cấu hình database nhưng không tự bảo đảm chịu lỗi độc lập. Hệ thống phụ thuộc Internet và dịch vụ Neon; xử lý timeout/lỗi một phần theo giới hạn MVP: không tự phục hồi sau crash, có thể cần đối soát thủ công.

## 5. API Gateway

Nginx làm reverse proxy và gateway routing [3]. Frontend chỉ gọi một địa chỉ; không chứa nghiệp vụ tại Gateway. Các service giao tiếp nội bộ qua tên container, không cần đi vòng qua Gateway. Chỉ công khai các route dành cho frontend; không chuyển tiếp route nội bộ.

| Prefix dự kiến | Đích |
|---|---|
| /api/auth, /api/users | user-service:3001 |
| /api/products | menu-service:3002 |
| /api/tables | table-service:3003 |
| /api/orders | order-service:3004 |
| /api/billing | billing-service:3005 |

Route, port và request/response theo [API Contract/OpenAPI chính thức](../api-doc/README.md). Không có /api/categories hoặc CRUD danh mục. Nginx chỉ route public API; /internal chỉ qua mạng service.

Repository strategy: DUT-KTPM/infrastructure, user-service, menu-service, table-service, order-service, billing-service, frontend; clone ngang hàng trong CSMS-workspace. Xem [Project Structure](../clean-architecture/project_structure.md). Không chia sẻ Domain BaseEntity; BaseOrmEntity/AuditableOrmEntity chỉ ở Infrastructure riêng từng service khi cần.

## 6. Architecture Decision Records (ADR)

| ID | Quyết định | Lý do | Đánh đổi |
|---|---|---|---|
| ADR-01 | 5 microservices | Ranh giới nghiệp vụ và yêu cầu môn học | Chi phí tích hợp |
| ADR-02 | REST đồng bộ | Dễ triển khai, debug | Phụ thuộc lúc chạy |
| ADR-03 | Database per Service | Quyền sở hữu dữ liệu | Giao dịch phân tán khó hơn |
| ADR-04 | 5 Neon Projects độc lập, mỗi service một database | Cô lập quyền sở hữu, quản lý PostgreSQL trên cloud | Phụ thuộc Internet/Neon, quản lý 5 cấu hình kết nối |
| ADR-05 | Nginx Gateway | Điểm truy cập thống nhất | Thêm thành phần hạ tầng |
| ADR-06 | Local transaction, Optimistic/Checkout Lock, atomic update, unique constraints và idempotency cơ bản | Bảo vệ dữ liệu cục bộ, minh họa kiến trúc trong 7 ngày | Partial failure/crash/delayed request có thể cần đối soát thủ công; không lưu tiến độ hoặc tự phục hồi |
| ADR-07 | Docker Compose mặc định 7 containers; PostgreSQL Docker chỉ dự phòng offline | Dễ chạy ứng dụng local/demo với Neon | Cần cấu hình riêng khi offline; chưa mở rộng đa máy |
| ADR-08 | Polyrepo: 7 repositories thuộc DUT-KTPM, clone ngang hàng | Sở hữu source/build độc lập; infrastructure quản lý docs, OpenAPI, Nginx, Compose | Phối hợp thay đổi provider/consumer và phiên bản tài liệu giữa repo |
| ADR-09 | DATABASE_URL riêng, TLS, TypeORM Migration và synchronize: false | Bảo vệ kết nối, kiểm soát thay đổi schema | Quản lý secret và migration theo service |

## 7. Câu hỏi bảo vệ

- Vì sao dùng Microservices cho quán nhỏ? Vì mục tiêu học tập và yêu cầu năm service; Modular Monolith có thể kinh tế hơn trong sản phẩm thực tế.
- Vì sao 5 Neon Projects? Mỗi service sở hữu database và thông tin kết nối riêng; vẫn giữ Database per Service và chia sẻ dữ liệu qua API.
- Vì sao không truy cập DB khác trực tiếp? Bảo vệ mô hình, quy tắc nghiệp vụ và giảm phụ thuộc vào schema nội bộ.
- Microservices có tự động đảm bảo chịu lỗi? Không. Cần xử lý timeout, lỗi một phần và kiểm thử; hệ thống còn điểm lỗi chung.

## 8. Tham khảo

1. Microsoft Azure Architecture Center, [Microservices architecture style](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices).
2. Chris Richardson, [Database per Service](https://microservices.io/patterns/data/database-per-service.html).
3. Microsoft Azure Architecture Center, [API gateway in microservices](https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway).

Các quyết định cụ thể của CSMS đã được nhóm thống nhất; nguồn lý thuyết cung cấp nguyên tắc, không bắt buộc cách triển khai của dự án.
