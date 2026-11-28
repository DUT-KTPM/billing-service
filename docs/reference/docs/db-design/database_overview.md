# 08 — Database Design Overview | CSMS

## 1. Phạm vi tinh gọn

Đồ án 7 ngày: 5 Neon Projects độc lập, Database per Service và **6 bảng**, chỉ một FK nội bộ order_items.order_id → orders.id. Không FK hoặc SQL xuyên service; chỉ synchronous REST. Compose mặc định Frontend, Nginx và 5 backend (7 containers); PostgreSQL Docker chỉ dự phòng phát triển/demo offline.

| Service | Database | Bảng sở hữu |
|---|---|---|
| User | neondb (user-service) | users |
| Menu | neondb (menu-service) | products |
| Table | neondb (table-service) | tables |
| Order | neondb (order-service) | orders, order_items |
| Billing | neondb (billing-service) | invoices |

ProductCategory chỉ DRINK, CAKE, SNACK; không có Category Entity/Repository hoặc CRUD danh mục. Không có bảng lưu tiến độ xử lý; đơn và invoice chính là dữ liệu dùng cho idempotency cơ bản.

## 2. Quy ước và ánh xạ

- UUID do ứng dụng sinh. Order ID do client giữ ổn định khi retry tạo đơn; staffId luôn lấy từ JWT đã xác thực.
- VND nguyên lưu BIGINT, giá/total invoice trong 1..9007199254740991; Money kiểm tra overflow ở cả cộng/nhân. Order không lưu subtotal/total, tính từ items. Invoice lưu tổng và snapshot JSONB bất biến.
- Truy vấn SUM/COUNT doanh thu bằng giá trị chính xác (PostgreSQL numeric/BIGINT dạng chuỗi hoặc BigInt nội bộ). Kiểm tra miền 0..9007199254740991 trước khi chuyển sang JavaScript number; bất kỳ tổng/count đầu ra nào vượt miền trả HTTP 500 REVENUE_OVERFLOW. JSON thành công luôn integer; không trả chuỗi hay số làm tròn.
- snake_case, TIMESTAMPTZ; ngày doanh thu theo Asia/Ho_Chi_Minh, khoảng [đầu ngày, đầu ngày kế tiếp). NOT NULL/UNIQUE/CHECK/FK không thay thế Domain Invariants.

## 3. Clean Architecture

Không Domain BaseEntity. BaseOrmEntity và AuditableOrmEntity chỉ là helper ánh xạ tùy chọn ở src/infrastructure/persistence/entities/, riêng từng service, không bảng riêng và không Active Record. Mapper chuyển Domain ↔ ORM; repository implementation và migrations thuộc Infrastructure. Domain Entity, Money và OrderState là TypeScript thuần. Có thể khai báo id/timestamps trực tiếp thay vì thêm lớp cha.

## 4. Neon và Migration

Mỗi service có DATABASE_URL riêng cho runtime và DIRECT_DATABASE_URL riêng dùng endpoint direct cho migration trên cùng Project sở hữu, database mặc định neondb, TLS bắt buộc; secret không vào Git/log. TypeORM synchronize: false ở mọi môi trường; migration theo service, không chạy đồng thời nhiều tiến trình. DDL là tài liệu tham chiếu, tách đúng khối database khi sau này viết migration; chưa chạy trên Neon.

## 5. Cơ chế dữ liệu giữ lại

- Table: atomic update, release đúng owner.
- Order: PK ID ổn định, partial unique index tối đa một OPEN/table, optimistic version và checkout_id nullable giữ khóa thanh toán.
- Invoice: checkout_id NOT NULL UNIQUE để nhận diện replay; order_id UNIQUE để tối đa một invoice/order. Không lưu bản ghi lần thử, payload request hoặc trạng thái thực thi riêng.
- Local transaction chỉ trong một service; không mở qua HTTP. Billing gọi Order/Table trực tiếp; compensation chỉ khi biết chắc an toàn, không rollback invoice đã commit.

MVP không tự động phục hồi sau crash và không bảo đảm nhất quán tuyệt đối khi partial failure/delayed request. Invoice đã ghi nhưng Order/Table chưa đồng bộ cần đối soát thủ công; retry checkout chỉ trả invoice hiện có, không tiếp tục phần còn thiếu. Xem [Data Consistency](../microservices-design/data_consistency.md) và [API Contract](../api-doc/README.md).
