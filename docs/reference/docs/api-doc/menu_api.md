# CSMS — Menu API Contract

Đọc [quy ước chung](api_conventions.md), [luồng tích hợp](integration_flows.md) và [OpenAPI chính thức](openapi/menu.openapi.yaml). REST đồng bộ; hợp đồng MVP cho đồ án 7 ngày, chưa triển khai backend.

| Method | Endpoint | Quyền | HTTP thành công |
|---|---|---|---|
| GET | `/api/products` | MANAGER, STAFF | 200 |
| POST | `/api/products` | MANAGER | 201 |
| GET | `/api/products/{id}` | MANAGER, STAFF | 200 |
| PATCH | `/api/products/{id}` | MANAGER | 200 |
| PATCH | `/api/products/{id}/status` | MANAGER | 200 |
| GET | `/internal/products/{id}` | order | 200 |

## GET `/api/products`

**Quyền:** MANAGER, STAFF. Tìm kiếm theo tên, lọc category/status; mặc định mọi trạng thái.

**Parameters**

```yaml
- name: search
  in: query
  required: false
  schema:
    type: string
- name: category
  in: query
  required: false
  schema:
    type: string
    enum:
      - DRINK
      - CAKE
      - SNACK
- name: status
  in: query
  required: false
  schema:
    type: string
    enum:
      - AVAILABLE
      - UNAVAILABLE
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
      $ref: "#/components/schemas/Product"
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

## POST `/api/products`

**Quyền:** MANAGER. Tạo sản phẩm AVAILABLE; danh mục cố định.

**Request body (bắt buộc)**

```yaml
type: object
properties:
  name:
    type: string
    minLength: 1
    maxLength: 150
  description:
    type: string
    nullable: true
  sellingPrice:
    type: integer
    minimum: 1
    maximum: 9007199254740991
  category:
    type: string
    enum:
      - DRINK
      - CAKE
      - SNACK
  imageUrl:
    type: string
    nullable: true
required:
  - name
  - sellingPrice
  - category
additionalProperties: false
```

**Responses**

- **201**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Product"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/api/products/{id}`

**Quyền:** MANAGER, STAFF. Chi tiết sản phẩm.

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
    $ref: "#/components/schemas/Product"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: PRODUCT_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## PATCH `/api/products/{id}`

**Quyền:** MANAGER. Sửa thông tin/giá; không cập nhật snapshot Order; body không rỗng.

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
minProperties: 1
properties:
  name:
    type: string
    minLength: 1
    maxLength: 150
  description:
    type: string
    nullable: true
  sellingPrice:
    type: integer
    minimum: 1
    maximum: 9007199254740991
  category:
    type: string
    enum:
      - DRINK
      - CAKE
      - SNACK
  imageUrl:
    type: string
    nullable: true
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Product"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: PRODUCT_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## PATCH `/api/products/{id}/status`

**Quyền:** MANAGER. Ngừng bán/mở bán.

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
  status:
    type: string
    enum:
      - AVAILABLE
      - UNAVAILABLE
required:
  - status
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Product"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: PRODUCT_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/internal/products/{id}`

**Quyền:** order. Giá và trạng thái hiện tại; UNAVAILABLE vẫn trả 200.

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
      name:
        type: string
        maxLength: 150
      sellingPrice:
        type: integer
        minimum: 1
        maximum: 9007199254740991
      status:
        type: string
        enum:
          - AVAILABLE
          - UNAVAILABLE
    required:
      - id
      - name
      - sellingPrice
      - status
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: PRODUCT_NOT_FOUND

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
Product:
  type: object
  properties:
    id:
      type: string
      format: uuid
    name:
      type: string
      maxLength: 150
    description:
      type: string
      nullable: true
    sellingPrice:
      type: integer
      minimum: 1
      maximum: 9007199254740991
    category:
      type: string
      enum:
        - DRINK
        - CAKE
        - SNACK
    imageUrl:
      type: string
      nullable: true
    status:
      type: string
      enum:
        - AVAILABLE
        - UNAVAILABLE
    createdAt:
      type: string
      format: date-time
    updatedAt:
      type: string
      format: date-time
  required:
    - id
    - name
    - description
    - sellingPrice
    - category
    - imageUrl
    - status
    - createdAt
    - updatedAt
  additionalProperties: false
```
