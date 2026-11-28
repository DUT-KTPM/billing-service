# 08 — Database Schema | CSMS MVP

Thiết kế tham chiếu: **6 bảng**, 5 database riêng, 1 FK nội bộ. Không có SQL xuyên service. DDL bên dưới đồng bộ từng khối với [database_schema.sql](database_schema.sql); chưa chạy trên PostgreSQL/Neon và chưa tạo TypeORM Migration.

BaseOrmEntity/AuditableOrmEntity chỉ ở Infrastructure khi cần; không Domain BaseEntity. Không có bảng riêng cho abstract class.

## User — neondb (user-service)

Bảng: users.

```sql
BEGIN;
CREATE TABLE users (
 id uuid PRIMARY KEY,
 username varchar(50) NOT NULL UNIQUE CHECK (username = lower(btrim(username)) AND username <> ''),
 password_hash varchar(255) NOT NULL,
 full_name varchar(100) NOT NULL,
 role varchar(20) NOT NULL CHECK (role IN ('MANAGER','STAFF')),
 status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','LOCKED')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
```

## Menu — neondb (menu-service)

Bảng: products.

```sql
BEGIN;
CREATE TABLE products (
 id uuid PRIMARY KEY,
 name varchar(150) NOT NULL,
 description text,
 category varchar(20) NOT NULL CHECK (category IN ('DRINK','CAKE','SNACK')),
 selling_price bigint NOT NULL CHECK (selling_price BETWEEN 1 AND 9007199254740991),
 image_url text,
 status varchar(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE','UNAVAILABLE')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_category ON products(category);
COMMIT;
```

## Table — neondb (table-service)

Bảng: tables.

```sql
BEGIN;
CREATE TABLE tables (
 id uuid PRIMARY KEY,
 name varchar(50) NOT NULL UNIQUE,
 capacity integer NOT NULL CHECK (capacity > 0),
 status varchar(20) NOT NULL DEFAULT 'AVAILABLE',
 current_order_id uuid UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((status = 'OCCUPIED' AND current_order_id IS NOT NULL) OR
 (status IN ('AVAILABLE','INACTIVE') AND current_order_id IS NULL))
);
COMMIT;
```

## Order — neondb (order-service)

Bảng: orders, order_items.

```sql
BEGIN;
CREATE TABLE orders (
 id uuid PRIMARY KEY,
 table_id uuid NOT NULL,
 staff_id uuid NOT NULL,
 status varchar(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','PAID','CANCELLED')),
 version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
 checkout_id uuid UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 closed_at timestamptz,
 CHECK ((status = 'OPEN' AND closed_at IS NULL) OR (status IN ('PAID','CANCELLED') AND closed_at IS NOT NULL)),
 CHECK (status <> 'PAID' OR checkout_id IS NOT NULL),
 CHECK (status <> 'CANCELLED' OR checkout_id IS NULL)
);
CREATE UNIQUE INDEX uq_orders_open_table ON orders(table_id) WHERE status = 'OPEN';
CREATE INDEX idx_orders_table_created ON orders(table_id, created_at DESC);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE TABLE order_items (
 id uuid PRIMARY KEY,
 order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
 product_id uuid NOT NULL,
 product_name varchar(150) NOT NULL,
 unit_price bigint NOT NULL CHECK (unit_price BETWEEN 1 AND 9007199254740991),
 quantity integer NOT NULL CHECK (quantity > 0),
 UNIQUE (order_id, product_id, unit_price)
);
-- The unique index above already supports order_id prefix lookups.
COMMIT;
```

## Billing — neondb (billing-service)

Bảng: invoices.

```sql
BEGIN;
CREATE TABLE invoices (
 id uuid PRIMARY KEY,
 checkout_id uuid NOT NULL UNIQUE,
 order_id uuid NOT NULL UNIQUE,
 table_id uuid NOT NULL,
 staff_id uuid NOT NULL,
 items jsonb NOT NULL CHECK (CASE WHEN jsonb_typeof(items) = 'array' THEN jsonb_array_length(items) > 0 ELSE false END),
 total_amount bigint NOT NULL CHECK (total_amount BETWEEN 1 AND 9007199254740991),
 payment_method varchar(20) NOT NULL CHECK (payment_method IN ('CASH','BANK_TRANSFER')),
 paid_at timestamptz NOT NULL
);
CREATE INDEX idx_invoices_paid_at ON invoices(paid_at);
COMMIT;
```

## Quy trình ghi và idempotency

`orders.id` là Order ID ổn định của create request. Kiểm tra tồn tại trước HTTP; replay cùng tableId/staffId trả Order hiện tại, kể cả terminal, không occupy lại. Không lưu payload vào bảng phụ. `orders.checkout_id` là khóa thanh toán và giữ lại sau PAID; `invoices.checkout_id` là định danh retry của invoice, UNIQUE trong neondb (billing-service). Hai cột này là tham chiếu logic, không FK xuyên database.

`invoices.order_id` UNIQUE bảo vệ mỗi đơn có tối đa một invoice. Cùng checkoutId chỉ trả invoice sau khi so khớp orderId/staffId/paymentMethod/totalAmount; expectedOrderVersion cũ không được kiểm tra lại ở nhánh replay. Checkout khác cho cùng order không tạo invoice mới. Domain/Repository bảo vệ tính bất biến của invoice và kiểm tra JSONB items/tổng; CHECK chỉ xác nhận mảng không rỗng.

Cập nhật Order cùng items bằng local transaction và compare-and-swap version; retry no-op không tăng version. Đọc Aggregate nhất quán trước khi tính tổng hoặc checkout. Partial unique index bảo vệ tối đa một OPEN/table, còn cập nhật status/checkout lock phải được kiểm tra ở Domain và CAS. Không giữ transaction qua HTTP.

```sql
UPDATE tables SET status='OCCUPIED', current_order_id=:orderId, updated_at=now()
WHERE id=:tableId AND status='AVAILABLE';
UPDATE tables SET status='AVAILABLE', current_order_id=NULL, updated_at=now()
WHERE id=:tableId AND status='OCCUPIED' AND current_order_id=:orderId;
UPDATE orders SET version=version+1, status=:status, checkout_id=:checkoutId,
 closed_at=:closedAt, updated_at=now()
WHERE id=:orderId AND version=:expectedVersion;
```

Nếu CAS không cập nhật dòng nào thì rollback items và trả VERSION_CONFLICT/not found. Occupy cùng owner là replay thành công; release khác owner trả released=false và không sửa bàn mới. Constraint là bảo vệ cục bộ, không ngăn mọi request đến trễ sau abort/release.

Thanh toán: khóa Order → INSERT invoice trong local transaction → mark-paid → release qua REST đồng bộ. Sau invoice commit không rollback thanh toán hoặc thu tiền lại. Nếu process crash hay downstream lỗi, dữ liệu có thể cần đối soát thủ công; không có lưu tiến độ hoặc tự tiếp tục sau restart.

## Doanh thu

```sql
SELECT count(*) AS invoice_count, coalesce(sum(total_amount),0) AS revenue
FROM invoices WHERE paid_at >= :startOfDay AND paid_at < :startOfNextDay;
```

Tính khoảng ngày theo Asia/Ho_Chi_Minh. Giữ số chính xác khi đọc SUM/COUNT, kiểm tra overflow trước Number conversion. Thành công trả JSON integer; vượt MAX_SAFE_INTEGER trả 500 REVENUE_OVERFLOW, không trả chuỗi/làm tròn. Không cần bảng doanh thu.

## Kiểm tra khi triển khai sau này

Migration từng database rỗng; đúng sáu bảng; constraint category/price/quantity/status; partial unique OPEN/table; unique invoice order/checkout; atomic owner update; rollback Aggregate khi version conflict; retry cùng ID; lỗi sau invoice commit không thu tiền lần hai. Chưa chạy DDL trong lần cập nhật tài liệu này; tham số :name là minh họa, không phải SQL chạy trực tiếp.
