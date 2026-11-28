# CSMS — Table API Contract

Đọc [quy ước chung](api_conventions.md), [luồng tích hợp](integration_flows.md) và [OpenAPI chính thức](openapi/table.openapi.yaml). REST đồng bộ; hợp đồng MVP cho đồ án 7 ngày, chưa triển khai backend.

| Method | Endpoint | Quyền | HTTP thành công |
|---|---|---|---|
| GET | `/api/tables` | MANAGER, STAFF | 200 |
| POST | `/api/tables` | MANAGER | 201 |
| GET | `/api/tables/{id}` | MANAGER, STAFF | 200 |
| PATCH | `/api/tables/{id}` | MANAGER, STAFF | 200 |
| POST | `/api/tables/{id}/deactivate` | MANAGER, STAFF | 200 |
| POST | `/api/tables/{id}/activate` | MANAGER, STAFF | 200 |
| GET | `/internal/tables/{id}` | order, billing | 200 |
| POST | `/internal/tables/{id}/occupy` | order | 200 |
| POST | `/internal/tables/{id}/release` | order, billing | 200 |

## GET `/api/tables`

**Quyền:** MANAGER, STAFF. Danh sách bàn toàn quán.

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    type: array
    items:
      $ref: "#/components/schemas/Table"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/api/tables`

**Quyền:** MANAGER. Tạo bàn AVAILABLE.

**Request body (bắt buộc)**

```yaml
type: object
properties:
  name:
    type: string
    minLength: 1
    maxLength: 50
  capacity:
    type: integer
    minimum: 1
    maximum: 2147483647
required:
  - name
  - capacity
additionalProperties: false
```

**Responses**

- **201**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Table"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **409**: TABLE_NAME_EXISTS

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/api/tables/{id}`

**Quyền:** MANAGER, STAFF. Chi tiết bàn.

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
    $ref: "#/components/schemas/Table"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: TABLE_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## PATCH `/api/tables/{id}`

**Quyền:** MANAGER, STAFF. Chỉ sửa tên/sức chứa; body không rỗng.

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
    maxLength: 50
  capacity:
    type: integer
    minimum: 1
    maximum: 2147483647
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/Table"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: TABLE_NOT_FOUND

- **409**: TABLE_NAME_EXISTS

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/api/tables/{id}/deactivate`

**Quyền:** MANAGER, STAFF. AVAILABLE → INACTIVE.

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
    $ref: "#/components/schemas/Table"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: TABLE_NOT_FOUND

- **409**: TABLE_INVALID_STATE

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/api/tables/{id}/activate`

**Quyền:** MANAGER, STAFF. INACTIVE → AVAILABLE.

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
    $ref: "#/components/schemas/Table"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: TABLE_NOT_FOUND

- **409**: TABLE_INVALID_STATE

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/internal/tables/{id}`

**Quyền:** order, billing. Đọc trạng thái và chủ sở hữu hiện tại.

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
    $ref: "#/components/schemas/Table"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: TABLE_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/internal/tables/{id}/occupy`

**Quyền:** order. Atomic conditional update; cùng orderId trả 200; bàn khác chủ hoặc inactive trả 409.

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
  orderId:
    type: string
    format: uuid
required:
  - orderId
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
      id:
        type: string
        format: uuid
      status:
        type: string
        enum:
          - OCCUPIED
      currentOrderId:
        type: string
        format: uuid
    required:
      - id
      - status
      - currentOrderId
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: TABLE_NOT_FOUND

- **409**: TABLE_INACTIVE, TABLE_OCCUPIED

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/internal/tables/{id}/release`

**Quyền:** order, billing. Chỉ giải phóng nếu currentOrderId khớp; khác chủ trả released=false, không thay đổi bàn.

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
  orderId:
    type: string
    format: uuid
required:
  - orderId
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
      released:
        type: boolean
      status:
        type: string
        enum:
          - AVAILABLE
          - OCCUPIED
          - INACTIVE
      currentOrderId:
        type: string
        format: uuid
        nullable: true
    required:
      - released
      - status
      - currentOrderId
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: TABLE_NOT_FOUND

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
Table:
  type: object
  properties:
    id:
      type: string
      format: uuid
    name:
      type: string
      maxLength: 50
    capacity:
      type: integer
      minimum: 1
      maximum: 2147483647
    status:
      type: string
      enum:
        - AVAILABLE
        - OCCUPIED
        - INACTIVE
    currentOrderId:
      type: string
      format: uuid
      nullable: true
    createdAt:
      type: string
      format: date-time
    updatedAt:
      type: string
      format: date-time
  required:
    - id
    - name
    - capacity
    - status
    - currentOrderId
    - createdAt
    - updatedAt
  additionalProperties: false
```
