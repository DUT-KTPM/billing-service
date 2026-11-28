# CSMS — User API Contract

Đọc [quy ước chung](api_conventions.md), [luồng tích hợp](integration_flows.md) và [OpenAPI chính thức](openapi/user.openapi.yaml). REST đồng bộ; hợp đồng MVP cho đồ án 7 ngày, chưa triển khai backend.

| Method | Endpoint | Quyền | HTTP thành công |
|---|---|---|---|
| POST | `/api/auth/login` | PUBLIC | 200 |
| POST | `/api/auth/logout` | MANAGER, STAFF | 204 |
| GET | `/api/users` | MANAGER | 200 |
| POST | `/api/users` | MANAGER | 201 |
| PATCH | `/api/users/{id}` | MANAGER | 200 |
| PATCH | `/api/users/{id}/status` | MANAGER | 200 |
| GET | `/internal/users/{id}/auth-status` | menu, table, order, billing | 200 |

## POST `/api/auth/login`

**Quyền:** PUBLIC. Đăng nhập; chuẩn hóa username; không trả passwordHash.

**Request body (bắt buộc)**

```yaml
type: object
properties:
  username:
    type: string
    minLength: 1
    maxLength: 50
  password:
    type: string
    minLength: 1
    format: password
required:
  - username
  - password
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
      accessToken:
        type: string
      tokenType:
        type: string
        enum:
          - Bearer
      expiresIn:
        type: integer
        minimum: 1
        maximum: 2147483647
        enum:
          - 1800
        description: JWT RS256 hết hạn sau 30 phút (1800 giây).
      user:
        type: object
        properties:
          id:
            type: string
            format: uuid
          username:
            type: string
            maxLength: 50
          fullName:
            type: string
            maxLength: 100
          role:
            type: string
            enum:
              - MANAGER
              - STAFF
        required:
          - id
          - username
          - fullName
          - role
        additionalProperties: false
    required:
      - accessToken
      - tokenType
      - expiresIn
      - user
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: INVALID_CREDENTIALS

- **403**: ACCOUNT_LOCKED

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## POST `/api/auth/logout`

**Quyền:** MANAGER, STAFF. Logout phía client: xóa token; endpoint 204 không thu hồi token đã cấp.

**Responses**

- **204**: No content

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/api/users`

**Quyền:** MANAGER. Danh sách tài khoản, không chứa passwordHash.

**Parameters**

```yaml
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
      $ref: "#/components/schemas/User"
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

## POST `/api/users`

**Quyền:** MANAGER. Tạo tài khoản ACTIVE; hash mật khẩu bằng bcrypt.

**Request body (bắt buộc)**

```yaml
type: object
properties:
  username:
    type: string
    minLength: 1
    maxLength: 50
  password:
    type: string
    minLength: 8
    format: password
  fullName:
    type: string
    minLength: 1
    maxLength: 100
  role:
    type: string
    enum:
      - MANAGER
      - STAFF
required:
  - username
  - password
  - fullName
  - role
additionalProperties: false
```

**Responses**

- **201**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/User"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **409**: USERNAME_ALREADY_EXISTS

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## PATCH `/api/users/{id}`

**Quyền:** MANAGER. Sửa họ tên, vai trò, username nếu cung cấp; body không rỗng.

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
  fullName:
    type: string
    minLength: 1
    maxLength: 100
  role:
    type: string
    enum:
      - MANAGER
      - STAFF
  username:
    type: string
    minLength: 1
    maxLength: 50
additionalProperties: false
```

**Responses**

- **200**: Success

```yaml
type: object
properties:
  data:
    $ref: "#/components/schemas/User"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: USER_NOT_FOUND

- **409**: USERNAME_ALREADY_EXISTS

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## PATCH `/api/users/{id}/status`

**Quyền:** MANAGER. Khóa/mở khóa tài khoản.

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
      - ACTIVE
      - LOCKED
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
    $ref: "#/components/schemas/User"
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: ACCOUNT_LOCKED, FORBIDDEN

- **404**: USER_NOT_FOUND

- **500**: INTERNAL_SERVER_ERROR

- **503**: DEPENDENCY_UNAVAILABLE

## GET `/internal/users/{id}/auth-status`

**Quyền:** menu, table, order, billing. Trả role/status hiện tại; không gọi auth-status đệ quy.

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
      role:
        type: string
        enum:
          - MANAGER
          - STAFF
      status:
        type: string
        enum:
          - ACTIVE
          - LOCKED
    required:
      - id
      - role
      - status
    additionalProperties: false
required:
  - data
additionalProperties: false
```

- **400**: VALIDATION_ERROR

- **401**: UNAUTHORIZED

- **403**: FORBIDDEN

- **404**: USER_NOT_FOUND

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
User:
  type: object
  properties:
    id:
      type: string
      format: uuid
    username:
      type: string
      maxLength: 50
    fullName:
      type: string
      maxLength: 100
    role:
      type: string
      enum:
        - MANAGER
        - STAFF
    status:
      type: string
      enum:
        - ACTIVE
        - LOCKED
    createdAt:
      type: string
      format: date-time
    updatedAt:
      type: string
      format: date-time
  required:
    - id
    - username
    - fullName
    - role
    - status
    - createdAt
    - updatedAt
  additionalProperties: false
```
