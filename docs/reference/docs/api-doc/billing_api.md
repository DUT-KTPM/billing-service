# CSMS — Billing API Contract

Đọc [quy ước chung](api_conventions.md), [luồng tích hợp](integration_flows.md) và [OpenAPI chính thức](openapi/billing.openapi.yaml). REST đồng bộ; hợp đồng MVP cho đồ án 7 ngày, chưa triển khai backend.

| Method | Endpoint | Quyền | HTTP thành công |
|---|---|---|---|
| GET | `/api/billing/orders/{id}/preview` | STAFF | 200 |
| POST | `/api/billing/orders/{id}/checkout` | STAFF | 200, 201 |
| GET | `/api/billing/invoices` | MANAGER | 200 |
| GET | `/api/billing/invoices/{id}` | MANAGER | 200 |
| GET | `/api/billing/revenue/daily` | MANAGER | 200 |

## GET `/api/billing/orders/{id}/preview`

**Quyền:** STAFF. Đọc Order OPEN không rỗng; không khóa, không ghi nhận tiền.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Preview"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **409**: CHECKOUT_IN_PROGRESS, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID

- **422**: ORDER_IS_EMPTY

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/api/billing/orders/{id}/checkout`

**Quyền:** STAFF. REST đồng bộ: Idempotency-Key là checkoutId UUID, lưu invoices.checkout_id UNIQUE. Nếu invoice cùng checkoutId/orderId/staffId/paymentMethod/expectedTotal tồn tại, trả 200 Invoice và không thu tiền, mark-paid hoặc release lại. Không kiểm tra lại expectedOrderVersion cũ ở nhánh replay. Nếu chưa có invoice: khóa Order, kiểm tra tổng, ghi invoice, mark-paid, release; hoàn tất trả 201 Invoice.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
- name: Idempotency-Key
  in: header
  required: true
  schema:
    type: string
    format: uuid
```

**Request body (bắt buộc)**

```yaml
type: object
properties:
  paymentMethod:
    type: string
    enum:
      - CASH
      - BANK_TRANSFER
  expectedOrderVersion:
    type: integer
    minimum: 1
    maximum: 2147483647
  expectedTotal:
    type: integer
    minimum: 1
    maximum: 9007199254740991
required:
  - paymentMethod
  - expectedOrderVersion
  - expectedTotal
additionalProperties: false
```

**Responses**

- **200**: Idempotent replay

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Invoice"
required:
  - data
additionalProperties: false
```

- **201**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Invoice"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **409**: CHECKOUT_IN_PROGRESS, IDEMPOTENCY_KEY_REUSED, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, PAYMENT_AMOUNT_CHANGED, VERSION_CONFLICT

- **422**: ORDER_IS_EMPTY

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE; lỗi một phần hoặc kết quả chưa rõ. Nếu invoice đã tồn tại, error.details.paymentRecorded=true kèm invoiceId/orderId/checkoutId và manualReconciliationRequired=true; không thu tiền lại và không rollback invoice. Timeout commit chưa rõ: không khẳng định chưa thanh toán; đối soát thủ công.

## GET `/api/billing/invoices`

**Quyền:** MANAGER. Danh sách hóa đơn đã ghi nhận; paidAt giảm dần.

**Parameters**

```yaml
- name: date
  in: query
  required: false
  schema:
    type: string
    format: date
- name: page
  in: query
  required: false
  schema:
    type: integer
    minimum: 1
    maximum: 2147483647
    default: 1
- name: limit
  in: query
  required: false
  schema:
    type: integer
    minimum: 1
    maximum: 100
    default: 20
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    type: array
    items:
      $ref: "#/components/schemas/Invoice"
  meta:
    type: object
    properties:
      page:
        type: integer
        minimum: 1
        maximum: 2147483647
      limit:
        type: integer
        minimum: 1
        maximum: 100
      total:
        type: integer
        minimum: 0
        maximum: 9007199254740991
    required:
      - page
      - limit
      - total
    additionalProperties: false
required:
  - data
  - meta
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/api/billing/invoices/{id}`

**Quyền:** MANAGER. Chi tiết hóa đơn bất biến.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Invoice"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: INVOICE_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/api/billing/revenue/daily`

**Quyền:** MANAGER. Doanh thu theo ngày Asia/Ho_Chi_Minh từ invoices đã ghi nhận. Cộng chính xác trước khi chuyển JavaScript number; nếu tổng, các tổng theo phương thức hoặc invoiceCount vượt 9007199254740991, trả HTTP 500 REVENUE_OVERFLOW, không trả số làm tròn hoặc chuỗi.

**Parameters**

```yaml
- name: date
  in: query
  required: true
  schema:
    type: string
    format: date
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    type: object
    properties:
      date:
        type: string
        format: date
      timezone:
        type: string
        enum:
          - Asia/Ho_Chi_Minh
      totalRevenue:
        type: integer
        minimum: 0
        maximum: 9007199254740991
      invoiceCount:
        type: integer
        minimum: 0
        maximum: 9007199254740991
      cashRevenue:
        type: integer
        minimum: 0
        maximum: 9007199254740991
      bankTransferRevenue:
        type: integer
        minimum: 0
        maximum: 9007199254740991
    required:
      - date
      - timezone
      - totalRevenue
      - invoiceCount
      - cashRevenue
      - bankTransferRevenue
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **500**: INTERNAL_SERVER_ERROR, REVENUE_OVERFLOW

- **503**: DEPENDENCY_UNAVAILABLE

## Schema giao tiếp của service

Request/response và internal API DTO do service cung cấp thuộc Presentation; DTO của service ngoài được gọi thuộc Infrastructure/external-dtos. Không chia sẻ class Domain/DTO xuyên repository.

```yaml
ErrorResponse:
  type: object
  properties:
    error:
      type: object
      properties:
        code:
          type: string
        message:
          type: string
        details:
          type: object
          nullable: true
          additionalProperties: true
      required:
        - code
        - message
        - details
      additionalProperties: false
  required:
    - error
  additionalProperties: false
Invoice:
  type: object
  properties:
    id:
      type: string
      format: uuid
    orderId:
      type: string
      format: uuid
    tableId:
      type: string
      format: uuid
    staffId:
      type: string
      format: uuid
    items:
      type: array
      items:
        type: object
        properties:
          productName:
            type: string
          unitPrice:
            type: integer
            minimum: 1
            maximum: 9007199254740991
          quantity:
            type: integer
            minimum: 1
            maximum: 2147483647
        required:
          - productName
          - unitPrice
          - quantity
        additionalProperties: false
    totalAmount:
      type: integer
      minimum: 1
      maximum: 9007199254740991
    paymentMethod:
      type: string
      enum:
        - CASH
        - BANK_TRANSFER
    paidAt:
      type: string
      format: date-time
    checkoutId:
      type: string
      format: uuid
  required:
    - id
    - orderId
    - tableId
    - staffId
    - items
    - totalAmount
    - paymentMethod
    - paidAt
    - checkoutId
  additionalProperties: false
Preview:
  type: object
  properties:
    orderId:
      type: string
      format: uuid
    orderVersion:
      type: integer
      minimum: 1
      maximum: 2147483647
    items:
      type: array
      items:
        type: object
        properties:
          productName:
            type: string
          unitPrice:
            type: integer
            minimum: 1
            maximum: 9007199254740991
          quantity:
            type: integer
            minimum: 1
            maximum: 2147483647
          subtotal:
            type: integer
            minimum: 1
            maximum: 9007199254740991
        required:
          - productName
          - unitPrice
          - quantity
          - subtotal
        additionalProperties: false
    totalAmount:
      type: integer
      minimum: 1
      maximum: 9007199254740991
  required:
    - orderId
    - orderVersion
    - items
    - totalAmount
  additionalProperties: false
```
