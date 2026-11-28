# CSMS — API conventions (MVP 7 ngày)

API Contract chính thức của DUT-KTPM/infrastructure ở docs/api-doc/, gồm Markdown và OpenAPI 3.0.3. REST/JSON đồng bộ; Nginx localhost:8080 chỉ route /api/auth, /api/users, /api/products, /api/tables, /api/orders, /api/billing. Không expose /internal hoặc backend port. Internal gọi qua Compose DNS theo tên service, port 3001–3005; Neon bắt buộc TLS.

## 1. JSON, xác thực và quyền

- JSON camelCase; UUID hợp lệ; thời gian ISO 8601 UTC, doanh thu theo ngày Asia/Ho_Chi_Minh. Database snake_case.
- JWT RS256, issuer csms-user-service, audience csms-api, hết hạn sau 30 phút. Xác minh chữ ký/algorithm/issuer/audience/expiry/sub. Kiểm tra role/status hiện tại qua User auth-status; fail closed nếu không xác minh được. Private key chỉ ở User, public key tại các service.
- Client-side logout: xóa token ở client; endpoint trả 204, không thu hồi token đã cấp trước expiry. Không thêm session/refresh token. Password tạo tài khoản tối thiểu 8 ký tự, lưu hash bcrypt.
- Pagination mặc định page=1, limit=20, max=100. Đây là quyết định cuối cùng của MVP.
- Internal dùng X-Service-Name + X-Service-Token riêng từng caller và allowlist theo endpoint. Không tin tên service hoặc role header tùy ý; không để secret trong frontend, Git hay log. User auth-status không gọi đệ quy chính nó.
- MANAGER và STAFF độc lập. Chỉ STAFF tạo/sửa/hủy Order và xác nhận thanh toán; chỉ MANAGER xem invoice/doanh thu. Các quyền còn lại theo BR/UC, không thay đổi. Product.category chỉ DRINK/CAKE/SNACK.
- DTO của endpoint provider thuộc Presentation (kể cả internal API DTO); DTO wire của service ngoài thuộc Infrastructure/external-dtos, gateway map sang Application input/output. Domain errors thuần TypeScript, exception filters map sang HTTP; không trả ORM Entity.

## 2. Validation, response và lỗi

Số lượng nguyên dương, version >=1, tiền VND số nguyên an toàn. Không nhận trường ngoài DTO. PATCH User/Product/Table có minProperties: 1 và additionalProperties: false; field riêng lẻ vẫn optional. Nullable khác optional.

Thành công `{data: ...}`, danh sách có `meta: {page, limit, total}` khi phân trang; 204 không body. Lỗi `{error: {code, message, details}}`, không lộ SQL/stack/secret. Frontend dùng code, không parse message. Không có phản hồi accepted/chờ tiếp tục; request REST kết thúc bằng kết quả hoặc lỗi.

Nếu invoice đã commit nhưng mark-paid/release lỗi: trả `503 DEPENDENCY_UNAVAILABLE`, details chứa `paymentRecorded: true`, `invoiceId`, `orderId`, `checkoutId`, `manualReconciliationRequired: true`. Không coi lỗi HTTP này là chưa thu tiền. Nếu kết quả commit chưa rõ, không khẳng định paymentRecorded=false, không tự thu thêm hoặc mở khóa; dùng cùng checkoutId để đọc lại invoice hoặc đối soát thủ công.

## 3. Idempotency cơ bản, không lưu request riêng

| Thao tác | Định danh và dữ liệu lưu | Nhánh retry |
|---|---|---|
| Create Order | Body orderId UUID ổn định → orders.id; staffId từ JWT, tableId trong orders | Nếu tồn tại, so tableId/staffId, trả 200 Order hiện tại trước occupy; khác dữ liệu trả 409 IDEMPOTENCY_KEY_REUSED. Lần đầu trả 201 |
| Cancel Order | orderId trên path; không Idempotency-Key riêng | Nếu đã CANCELLED, không tăng version, có thể release lại đúng owner; giữ CANCELLED nếu release lỗi |
| Checkout | Header Idempotency-Key UUID = checkoutId → invoices.checkout_id NOT NULL UNIQUE; invoices.order_id UNIQUE | Invoice cùng checkoutId/orderId/staffId/paymentMethod/expectedTotal trả 200; expectedOrderVersion cũ không được kiểm tra lại. Khác dữ liệu trả 409 IDEMPOTENCY_KEY_REUSED; cùng order nhưng key khác trả ORDER_ALREADY_PAID |
| Chỉnh sửa món | expectedVersion trong request, local transaction/CAS | Đọc lại khi mất phản hồi; không tự cộng món lại bằng version mới |
| Mark-paid | orders.checkout_id và status PAID | Cùng ID đã PAID là no-op, không đổi version/closedAt |
| Release Table | current_order_id phải khớp orderId | Khác owner trả released=false, không sửa bàn mới |

Billing tra invoice trước prepare; UNIQUE conflict được đọc lại để phân loại replay/conflict. Retry checkout chỉ trả invoice, không tự chạy mark-paid/release bị thiếu. 200 Invoice xác nhận thanh toán đã ghi nhận, không bảo đảm trạng thái Order/Table đã đồng bộ sau một lỗi trước đó. Không lưu expected version, payload hash hoặc kết quả lần thử vào bảng phụ. Client giữ ID khi mất phản hồi, không tự sinh key mới và gửi song song.

Compensation chỉ trong request đang chạy khi biết chắc an toàn, chưa có invoice và không có insert/commit/request khác chưa rõ kết quả. Sau khi invoice tồn tại, không rollback thanh toán, không thu tiền lại. Process crash hoặc delayed request có thể cần đối soát thủ công; không có cơ chế tự động tiếp tục hoặc API xem tiến độ.

## 4. Doanh thu và overflow

Tính SUM/COUNT bằng giá trị chính xác, kiểm tra 0..9007199254740991 trước chuyển JavaScript number cho totalRevenue, cashRevenue, bankTransferRevenue, invoiceCount và tổng phân trang khi dùng. Riêng API doanh thu nếu bất kỳ trường số đầu ra vượt giới hạn trả HTTP 500 REVENUE_OVERFLOW. Thành công vẫn JSON integer; không chuyển contract sang chuỗi hoặc trả số làm tròn. Money tại Domain cũng kiểm tra tràn phép cộng/nhân.

## 5. HTTP và error codes

| Code | HTTP |
|---|---:|
| ACCOUNT_LOCKED | 403 |
| CHECKOUT_IN_PROGRESS | 409 |
| DEPENDENCY_UNAVAILABLE | 503 |
| FORBIDDEN | 403 |
| IDEMPOTENCY_KEY_REUSED | 409 |
| INTERNAL_SERVER_ERROR | 500 |
| INVALID_CHECKOUT_ID | 409 |
| INVALID_CREDENTIALS | 401 |
| INVOICE_NOT_FOUND | 404 |
| ORDER_ALREADY_CANCELLED | 409 |
| ORDER_ALREADY_PAID | 409 |
| ORDER_IS_EMPTY | 422 |
| ORDER_ITEM_NOT_FOUND | 404 |
| ORDER_NOT_FOUND | 404 |
| PAYMENT_AMOUNT_CHANGED | 409 |
| PRODUCT_NOT_FOUND | 404 |
| PRODUCT_PRICE_CHANGED | 409 |
| PRODUCT_UNAVAILABLE | 409 |
| TABLE_INACTIVE | 409 |
| TABLE_INVALID_STATE | 409 |
| TABLE_NAME_EXISTS | 409 |
| TABLE_NOT_FOUND | 404 |
| TABLE_OCCUPIED | 409 |
| UNAUTHORIZED | 401 |
| USERNAME_ALREADY_EXISTS | 409 |
| USER_NOT_FOUND | 404 |
| VALIDATION_ERROR | 400 |
| VERSION_CONFLICT | 409 |
| REVENUE_OVERFLOW | 500 |


Các code CHECKOUT_IN_PROGRESS/INVALID_CHECKOUT_ID phục vụ checkout lock vẫn giữ lại; không phải trạng thái tiến độ. IDEMPOTENCY_KEY_REUSED phục vụ xung đột định danh cơ bản của create/checkout. Xem OpenAPI theo service để biết code của từng endpoint.

## 6. Giới hạn thiết kế

5 Neon Projects riêng, DATABASE_URL riêng qua TLS; TypeORM Migration, synchronize: false. Chỉ local transaction, optimistic/checkout lock, atomic update và constraint trong mỗi database. Không bảo đảm nhất quán tuyệt đối khi partial failure, process crash hoặc delayed request; không tự phục hồi sau restart. Không bổ sung bảng, tác vụ nền hay công nghệ mới để xử lý các trường hợp này.

Đây là hợp đồng thiết kế; chưa có backend hoặc kết quả kiểm thử runtime. [README](README.md), [integration flows](integration_flows.md), [Data Consistency](../microservices-design/data_consistency.md) là các tài liệu liên quan.
