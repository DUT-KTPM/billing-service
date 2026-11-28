# CSMS — Class Diagrams (Domain Model)

Sơ đồ Mermaid cho 5 Bounded Context, ở mức Domain Model. Các enum và interface được minh họa; chữ ký phương thức và kiểu lưu trữ sẽ được hoàn thiện ở các giai đoạn sau. Không có quan hệ đối tượng trực tiếp xuyên service; chỉ tham chiếu ID. Các trường thời gian/nullable được giản lược trong một số sơ đồ để dễ đọc; xem domain_models.md để biết đầy đủ thuộc tính.

## 1. User Service

```mermaid
classDiagram
    class User {
        -id: string
        -username: string
        -passwordHash: string
        -fullName: string
        -role: Role
        -status: AccountStatus
        +updateProfile()
        +changeRole()
        +lock()
        +unlock()
        +isActive() bool
    }
    class Role {
        <<enumeration>>
        MANAGER
        STAFF
    }
    class AccountStatus {
        <<enumeration>>
        ACTIVE
        LOCKED
    }
    class IUserRepository {
        <<interface>>
        +findById()
        +findByUsername()
        +findAll()
        +save()
    }
    User --> Role
    User --> AccountStatus
    IUserRepository ..> User
```

## 2. Menu Service

```mermaid
classDiagram
    class Product {
        -id: string
        -name: string
        -description: string
        -sellingPrice: number
        -category: ProductCategory
        -imageUrl: string
        -status: ProductStatus
        +updateInfo()
        +changePrice()
        +enableSelling()
        +disableSelling()
        +isAvailable() bool
    }
    class ProductCategory {
        <<enumeration>>
        DRINK
        CAKE
        SNACK
    }
    class ProductStatus {
        <<enumeration>>
        AVAILABLE
        UNAVAILABLE
    }
    class IProductRepository {
        <<interface>>
        +findById()
        +findAll()
        +save()
    }
    Product --> ProductCategory
    Product --> ProductStatus
    IProductRepository ..> Product
```

Product là Aggregate; category là enum cố định DRINK, CAKE, SNACK, không phải Entity hoặc quan hệ tới bảng categories. Không có Domain BaseEntity hoặc base class dùng chung giữa service.

## 3. Table Service

```mermaid
classDiagram
    class Table {
        -id: string
        -name: string
        -capacity: number
        -status: TableStatus
        -currentOrderId: string
        +updateInfo()
        +occupy(orderId)
        +release(orderId)
        +deactivate()
        +activate()
        +isAvailable() bool
    }
    class TableStatus {
        <<enumeration>>
        AVAILABLE
        OCCUPIED
        INACTIVE
    }
    class ITableRepository {
        <<interface>>
        +findById()
        +findAll()
        +save()
        +tryOccupy()
        +releaseIfOwned()
    }
    Table --> TableStatus
    ITableRepository ..> Table
```

currentOrderId có thể null. Các thao tác chiếm dụng và giải phóng phải nguyên tử, kiểm tra chủ sở hữu.

## 4. Order Service

```mermaid
classDiagram
    class Order {
        <<AggregateRoot>>
        -id: string
        -tableId: string
        -staffId: string
        -items: OrderItem[]
        -status: OrderStatus
        -version: number
        -checkoutId: string
        +addItem()
        +updateItemQuantity()
        +removeItem()
        +calculateTotal() Money
        +prepareCheckout()
        +abortCheckout()
        +markAsPaid()
        +cancel()
    }
    class OrderItem {
        <<Entity>>
        -id: string
        -productId: string
        -productName: string
        -unitPrice: Money
        -quantity: number
        +changeQuantity()
        +calculateSubtotal() Money
    }
    class Money {
        <<ValueObject>>
        -amount: number
        +add() Money
        +multiply() Money
        +equals() bool
    }
    class OrderStatus {
        <<enumeration>>
        OPEN
        PAID
        CANCELLED
    }
    class OrderState {
        <<interface>>
    }
    class IOrderRepository {
        <<interface>>
        +findById()
        +findOpenByTableId()
        +findAll()
        +save()
    }
    Order "1" *-- "0..*" OrderItem
    OrderItem *-- Money
    Order --> OrderStatus
    Order --> OrderState
    IOrderRepository ..> Order
```

Order là ranh giới nhất quán; mọi sửa đổi OrderItem thông qua Order. checkoutId nullable; version dùng kiểm soát đồng thời. OrderState theo tài liệu State Pattern; ba trạng thái nghiệp vụ giữ nguyên.

## 5. Billing Service

```mermaid
classDiagram
    class Invoice {
        <<AggregateRoot>>
        -id: string
        -checkoutId: string
        -orderId: string
        -tableId: string
        -staffId: string
        -items: InvoiceItemSnapshot[]
        -totalAmount: Money
        -paymentMethod: PaymentMethod
        -paidAt: Date
        +create()
        +getTotal() Money
    }
    class InvoiceItemSnapshot {
        <<ValueObject>>
        -productName: string
        -unitPrice: Money
        -quantity: number
        +calculateSubtotal() Money
    }
    class Money {
        <<ValueObject>>
        -amount: number
        +add() Money
        +multiply() Money
        +equals() bool
    }
    class PaymentMethod {
        <<enumeration>>
        CASH
        BANK_TRANSFER
    }
    class IInvoiceRepository {
        <<interface>>
        +findById()
        +findByOrderId()
        +findByCheckoutId()
        +findByDate()
        +save()
    }
    Invoice --> PaymentMethod
    Invoice *-- Money
    Invoice "1" *-- "1..*" InvoiceItemSnapshot
    InvoiceItemSnapshot *-- Money
    IInvoiceRepository ..> Invoice
```

InvoiceItemSnapshot là bản chụp bất biến, không cần danh tính nghiệp vụ riêng. Billing Use Case gọi REST đồng bộ; không có đối tượng lưu tiến độ riêng. Money của Billing là class độc lập với Money của Order.

## 6. Quy ước và tài liệu tham khảo

- `*--`: composition; `-->`: liên kết có hướng; `..>`: phụ thuộc; `--`: association.
- Các sơ đồ không phải ERD, không quy định kiểu SQL hoặc FK xuyên database.
- [Microsoft: Tactical DDD](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd)
- [Martin Fowler: DDD Aggregate](https://martinfowler.com/bliki/DDD_Aggregate.html)
- [Martin Fowler: Value Object](https://martinfowler.com/bliki/ValueObject.html)
