# CSMS — Order API Contract

Đọc [quy ước chung](api_conventions.md), [luồng tích hợp](integration_flows.md) và [OpenAPI chính thức](openapi/order.openapi.yaml). REST đồng bộ; hợp đồng MVP cho đồ án 7 ngày, chưa triển khai backend.

| Method | Endpoint | Quyền | HTTP thành công |
|---|---|---|---|
| POST | `/api/orders` | STAFF | 200, 201 |
| GET | `/api/orders` | MANAGER, STAFF | 200 |
| GET | `/api/orders/active` | MANAGER, STAFF | 200 |
| GET | `/api/orders/{id}` | MANAGER, STAFF | 200 |
| POST | `/api/orders/{id}/items` | STAFF | 200 |
| PATCH | `/api/orders/{id}/items/{itemId}` | STAFF | 200 |
| DELETE | `/api/orders/{id}/items/{itemId}` | STAFF | 200 |
| POST | `/api/orders/{id}/cancel` | STAFF | 200 |
| GET | `/internal/orders/{id}` | billing | 200 |
| POST | `/internal/orders/{id}/prepare-checkout` | billing | 200 |
| POST | `/internal/orders/{id}/mark-paid` | billing | 200 |
| POST | `/internal/orders/{id}/abort-checkout` | billing | 200 |

## POST `/api/orders`

**Quyền:** STAFF. Tạo Order OPEN rỗng bằng orderId UUID do client giữ ổn định. Nếu ID đã tồn tại và tableId/staffId khớp, trả Order hiện tại (200), không occupy hoặc tạo lại; khác dữ liệu trả 409 IDEMPOTENCY_KEY_REUSED. staffId lấy từ JWT.

**Request body (bắt buộc)**

```yaml
type: object
properties:
  tableId:
    type: string
    format: uuid
  orderId:
    type: string
    format: uuid
required:
  - orderId
  - tableId
additionalProperties: false
```

**Responses**

- **200**: Idempotent replay: Order hiện tại, kể cả PAID/CANCELLED; không tạo lại.

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Order"
required:
  - data
additionalProperties: false
```

- **201**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Order"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: TABLE_NOT_FOUND

- **409**: IDEMPOTENCY_KEY_REUSED, TABLE_INACTIVE, TABLE_OCCUPIED

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE; kết quả chưa rõ hoặc chiếm bàn/lưu Order chỉ thành công một phần. Dùng cùng orderId; có thể cần đối soát thủ công.

## GET `/api/orders`

**Quyền:** MANAGER, STAFF. Lịch sử; sắp xếp createdAt giảm dần, id làm tie-breaker.

**Parameters**

```yaml
- name: tableId
  in: query
  required: false
  schema:
    type: string
    format: uuid
- name: status
  in: query
  required: false
  schema:
    type: string
    enum:
      - OPEN
      - PAID
      - CANCELLED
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
      $ref: "#/components/schemas/Order"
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

## GET `/api/orders/active`

**Quyền:** MANAGER, STAFF. Đơn OPEN theo bàn; data:null nếu không có.

**Parameters**

```yaml
- name: tableId
  in: query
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
    type: object
    properties:
      id:
        type: string
        format: uuid
      tableId:
        type: string
        format: uuid
      staffId:
        type: string
        format: uuid
      status:
        type: string
        enum:
          - OPEN
          - PAID
          - CANCELLED
      version:
        type: integer
        minimum: 1
        maximum: 2147483647
      isCheckingOut:
        type: boolean
      items:
        type: array
        items:
          type: object
          properties:
            id:
              type: string
              format: uuid
            productId:
              type: string
              format: uuid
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
            - id
            - productId
            - productName
            - unitPrice
            - quantity
            - subtotal
          additionalProperties: false
      totalAmount:
        type: integer
        minimum: 0
        maximum: 9007199254740991
      createdAt:
        type: string
        format: date-time
      updatedAt:
        type: string
        format: date-time
      closedAt:
        type: string
        format: date-time
        nullable: true
    required:
      - id
      - tableId
      - staffId
      - status
      - version
      - isCheckingOut
      - items
      - totalAmount
      - createdAt
      - updatedAt
      - closedAt
    additionalProperties: false
    nullable: true
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/api/orders/{id}`

**Quyền:** MANAGER, STAFF. Chi tiết đơn.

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
    $ref: "#/components/schemas/Order"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/api/orders/{id}/items`

**Quyền:** STAFF. Thêm số lượng; lấy giá chính thức từ Menu; gộp cùng productId và unitPrice.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Request body (bắt buộc)**

```yaml
type: object
properties:
  productId:
    type: string
    format: uuid
  quantity:
    type: integer
    minimum: 1
    maximum: 2147483647
  expectedVersion:
    type: integer
    minimum: 1
    maximum: 2147483647
required:
  - productId
  - quantity
  - expectedVersion
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Order"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: ORDER_NOT_FOUND, PRODUCT_NOT_FOUND

- **409**: CHECKOUT_IN_PROGRESS, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, PRODUCT_UNAVAILABLE, VERSION_CONFLICT

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## PATCH `/api/orders/{id}/items/{itemId}`

**Quyền:** STAFF. Quantity là số lượng tuyệt đối; giảm giữ giá; tăng phải kiểm tra Menu; giá đổi thì dùng Add Item.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
- name: itemId
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Request body (bắt buộc)**

```yaml
type: object
properties:
  quantity:
    type: integer
    minimum: 1
    maximum: 2147483647
  expectedVersion:
    type: integer
    minimum: 1
    maximum: 2147483647
required:
  - quantity
  - expectedVersion
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Order"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: ORDER_ITEM_NOT_FOUND, ORDER_NOT_FOUND, PRODUCT_NOT_FOUND

- **409**: CHECKOUT_IN_PROGRESS, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, PRODUCT_PRICE_CHANGED, PRODUCT_UNAVAILABLE, VERSION_CONFLICT

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## DELETE `/api/orders/{id}/items/{itemId}`

**Quyền:** STAFF. Xóa dòng món; đơn rỗng vẫn OPEN.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
- name: itemId
  in: path
  required: true
  schema:
    type: string
    format: uuid
- name: expectedVersion
  in: query
  required: true
  schema:
    type: integer
    minimum: 1
    maximum: 2147483647
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Order"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: ORDER_ITEM_NOT_FOUND, ORDER_NOT_FOUND

- **409**: CHECKOUT_IN_PROGRESS, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, VERSION_CONFLICT

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/api/orders/{id}/cancel`

**Quyền:** STAFF. Kiểm tra expectedVersion và checkout lock, lưu CANCELLED trong local transaction rồi release đúng owner. Nếu đã CANCELLED, trả Order hiện tại, có thể gọi lại release đúng owner; không tăng version. Không có Idempotency-Key hoặc bản ghi theo dõi thao tác.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Request body (bắt buộc)**

```yaml
type: object
properties:
  expectedVersion:
    type: integer
    minimum: 1
    maximum: 2147483647
required:
  - expectedVersion
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Order"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **409**: CHECKOUT_IN_PROGRESS, ORDER_ALREADY_PAID, VERSION_CONFLICT

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE; Order có thể đã CANCELLED nhưng Table chưa được giải phóng. Đọc lại dữ liệu và đối soát thủ công, không mở lại đơn.

## GET `/internal/orders/{id}`

**Quyền:** billing. Đọc snapshot hiện tại cho Billing; gồm checkoutId nullable. Không trả tiến độ xử lý.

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
    type: object
    properties:
      id:
        type: string
        format: uuid
      tableId:
        type: string
        format: uuid
      staffId:
        type: string
        format: uuid
      status:
        type: string
        enum:
          - OPEN
          - PAID
          - CANCELLED
      version:
        type: integer
        minimum: 1
        maximum: 2147483647
      isCheckingOut:
        type: boolean
      items:
        type: array
        items:
          type: object
          properties:
            id:
              type: string
              format: uuid
            productId:
              type: string
              format: uuid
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
            - id
            - productId
            - productName
            - unitPrice
            - quantity
            - subtotal
          additionalProperties: false
      totalAmount:
        type: integer
        minimum: 0
        maximum: 9007199254740991
      createdAt:
        type: string
        format: date-time
      updatedAt:
        type: string
        format: date-time
      closedAt:
        type: string
        format: date-time
        nullable: true
      checkoutId:
        type: string
        format: uuid
        nullable: true
    required:
      - id
      - tableId
      - staffId
      - status
      - version
      - isCheckingOut
      - items
      - totalAmount
      - createdAt
      - updatedAt
      - closedAt
      - checkoutId
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/internal/orders/{id}/prepare-checkout`

**Quyền:** billing. Khóa đơn OPEN không rỗng với version đúng; cùng checkoutId đang khóa trả snapshot trước khi kiểm tra version.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Request body (bắt buộc)**

```yaml
type: object
properties:
  checkoutId:
    type: string
    format: uuid
  expectedVersion:
    type: integer
    minimum: 1
    maximum: 2147483647
required:
  - checkoutId
  - expectedVersion
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    type: object
    properties:
      orderId:
        type: string
        format: uuid
      tableId:
        type: string
        format: uuid
      checkoutId:
        type: string
        format: uuid
      status:
        type: string
        enum:
          - OPEN
      version:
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
          required:
            - productName
            - unitPrice
            - quantity
          additionalProperties: false
      totalAmount:
        type: integer
        minimum: 1
        maximum: 9007199254740991
    required:
      - orderId
      - tableId
      - checkoutId
      - status
      - version
      - items
      - totalAmount
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **409**: CHECKOUT_IN_PROGRESS, INVALID_CHECKOUT_ID, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, VERSION_CONFLICT

- **422**: ORDER_IS_EMPTY

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/internal/orders/{id}/mark-paid`

**Quyền:** billing. Chỉ khóa đúng checkoutId; PAID cùng ID trả thành công không đổi version/closedAt.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Request body (bắt buộc)**

```yaml
type: object
properties:
  checkoutId:
    type: string
    format: uuid
required:
  - checkoutId
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    type: object
    properties:
      orderId:
        type: string
        format: uuid
      status:
        type: string
        enum:
          - PAID
      version:
        type: integer
        minimum: 1
        maximum: 2147483647
      closedAt:
        type: string
        format: date-time
    required:
      - orderId
      - status
      - version
      - closedAt
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **409**: INVALID_CHECKOUT_ID, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, VERSION_CONFLICT

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/internal/orders/{id}/abort-checkout`

**Quyền:** billing. Compensation trực tiếp: Billing chỉ gọi khi biết chắc chưa có invoice, không có insert/commit hoặc request thanh toán còn chưa rõ kết quả. Chỉ mở khóa đúng checkoutId; OPEN đã không có khóa trả 200 aborted=false, không tăng version. Không tự mở khóa khi timeout. Không lưu kết quả abort để chặn delayed request.

**Parameters**

```yaml
- name: id
  in: path
  required: true
  schema:
    type: string
    format: uuid
```

**Request body (bắt buộc)**

```yaml
type: object
properties:
  checkoutId:
    type: string
    format: uuid
required:
  - checkoutId
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    type: object
    properties:
      orderId:
        type: string
        format: uuid
      aborted:
        type: boolean
      version:
        type: integer
        minimum: 1
        maximum: 2147483647
      isCheckingOut:
        type: boolean
    required:
      - orderId
      - aborted
      - version
      - isCheckingOut
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: ORDER_NOT_FOUND

- **409**: INVALID_CHECKOUT_ID, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, VERSION_CONFLICT

- **500**: INTERNAL_SERVER_ERROR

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
Order:
  type: object
  properties:
    id:
      type: string
      format: uuid
    tableId:
      type: string
      format: uuid
    staffId:
      type: string
      format: uuid
    status:
      type: string
      enum:
        - OPEN
        - PAID
        - CANCELLED
    version:
      type: integer
      minimum: 1
      maximum: 2147483647
    isCheckingOut:
      type: boolean
    items:
      type: array
      items:
        type: object
        properties:
          id:
            type: string
            format: uuid
          productId:
            type: string
            format: uuid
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
          - id
          - productId
          - productName
          - unitPrice
          - quantity
          - subtotal
        additionalProperties: false
    totalAmount:
      type: integer
      minimum: 0
      maximum: 9007199254740991
    createdAt:
      type: string
      format: date-time
    updatedAt:
      type: string
      format: date-time
    closedAt:
      type: string
      format: date-time
      nullable: true
  required:
    - id
    - tableId
    - staffId
    - status
    - version
    - isCheckingOut
    - items
    - totalAmount
    - createdAt
    - updatedAt
    - closedAt
  additionalProperties: false
```
