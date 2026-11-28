# 08 — Database Diagrams | CSMS MVP

5 Neon Projects, 6 bảng và 1 FK nội bộ. UUID tham chiếu xuyên service chỉ là ID logic, không phải FK hoặc truy cập SQL xuyên database. Mỗi service sở hữu đúng database của mình.

## User — neondb (user-service)

```mermaid
erDiagram
  USERS {
    uuid id PK
    varchar username UK
    varchar password_hash
    varchar full_name
    varchar role
    varchar status
    timestamptz created_at
    timestamptz updated_at
  }
```

## Menu — neondb (menu-service)

```mermaid
erDiagram
  PRODUCTS {
    uuid id PK
    varchar name
    text description
    varchar category
    bigint selling_price
    text image_url
    varchar status
    timestamptz created_at
    timestamptz updated_at
  }
```

## Table — neondb (table-service)

```mermaid
erDiagram
  TABLES {
    uuid id PK
    varchar name UK
    integer capacity
    varchar status
    uuid current_order_id UK
    timestamptz created_at
    timestamptz updated_at
  }
```

## Order — neondb (order-service)

```mermaid
erDiagram
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS {
    uuid id PK
    uuid table_id
    uuid staff_id
    varchar status
    integer version
    uuid checkout_id UK
    timestamptz created_at
    timestamptz updated_at
    timestamptz closed_at
  }
  ORDER_ITEMS {
    uuid id PK
    uuid order_id FK
    uuid product_id
    varchar product_name
    bigint unit_price
    integer quantity
  }
```

## Billing — neondb (billing-service)

```mermaid
erDiagram
  INVOICES {
    uuid id PK
    uuid checkout_id UK
    uuid order_id UK
    uuid table_id
    uuid staff_id
    jsonb items
    bigint total_amount
    varchar payment_method
    timestamptz paid_at
  }
```

orders.checkout_id khóa Order, invoices.checkout_id UNIQUE nhận diện retry thanh toán, invoices.order_id UNIQUE giới hạn một invoice/order. Partial unique index orders(table_id) WHERE status='OPEN' bảo vệ một OPEN/bàn. Category chỉ DRINK/CAKE/SNACK.

## Luồng thanh toán đồng bộ

```mermaid
flowchart LR
  B[Billing Use Case] -->|prepare-checkout| O[Order API]
  B -->|local transaction| I[(invoices)]
  B -->|mark-paid| O
  B -->|release đúng orderId| T[Table API]
```

Sau invoice commit, lỗi các bước tiếp theo không làm xóa invoice hoặc thu tiền lại. Không tự tiếp tục sau process crash; lỗi một phần hoặc request trễ có thể cần đối soát thủ công.

## ORM tùy chọn, không phải Domain BaseEntity

```mermaid
classDiagram
  class BaseOrmEntity {
    <<abstract>>
    +id: string
  }
  class AuditableOrmEntity {
    <<abstract>>
    +createdAt: Date
    +updatedAt: Date
  }
  BaseOrmEntity <|-- AuditableOrmEntity
  AuditableOrmEntity <|-- OrderOrmEntity
  BaseOrmEntity <|-- OrderItemOrmEntity
```

Các lớp này chỉ thuộc Infrastructure của một service khi cần; không bảng riêng và không chia sẻ giữa service. Mapper rehydrate Domain Order/State từ dữ liệu đã lưu là thao tác ánh xạ thông thường, không phải cơ chế tự động phục hồi nghiệp vụ sau crash.
