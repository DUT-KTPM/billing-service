# CSMS — Rà soát thiết kế MVP 7 ngày

Báo cáo lịch sử của bước tinh gọn thiết kế, ngày 28/11/2026. Trạng thái Project Initialization mới hơn được ghi riêng tại [project_initialization.md](project_initialization.md). Đây là tài liệu thiết kế cho đồ án môn Kiến trúc phần mềm, tập trung Design Patterns, DDD, Clean Architecture và Microservices. Chỉ sửa tài liệu Markdown, OpenAPI YAML và SQL DDL tham chiếu; chưa triển khai ứng dụng hoặc chạy migration.

## Những mâu thuẫn đã giải quyết

| Phần cũ | Quyết định cuối cùng |
|---|---|
| Lưu tiến độ tạo/hủy/checkout và tự tiếp tục khi process chết | Bỏ hoàn toàn; synchronous REST trực tiếp, partial failure/crash/delayed request có thể cần đối soát thủ công |
| 8 bảng, gồm hai bảng tiến độ | Chỉ 6 bảng: users, products, tables, orders, order_items, invoices; một FK nội bộ order_items.order_id |
| Idempotency dựa request ledger và payload đã lưu | Create dùng orders.id ổn định và so tableId/staffId; checkout dùng invoices.checkout_id NOT NULL UNIQUE, cùng UNIQUE(order_id) |
| API xem tiến độ, DTO/trạng thái kỹ thuật và phản hồi 202 | Bỏ; checkout trả Invoice 201/200 hoặc lỗi, không tự thực hiện các bước thiếu khi replay |
| Retry cancel trả conflict trên CANCELLED | Application trả đơn hiện tại trước Domain mutation, không tăng version, có thể release lại đúng owner |
| Chờ xác nhận logout/password/pagination | Đã chốt client-side logout, JWT RS256 30 phút, password tối thiểu 8 ký tự, page=1/limit=20/max=100 |
| Chờ chọn kiểu doanh thu khi vượt safe integer | Giữ JSON integer; kiểm tra chính xác trước Number conversion; vượt giới hạn trả 500 REVENUE_OVERFLOW |
| ORM rehydrate có thể bị hiểu nhầm là crash recovery | Giữ mapper dựng Domain/State từ dữ liệu đã lưu; không tự tiếp tục nghiệp vụ bị gián đoạn |

Các cơ chế giữ lại: Local Transaction, Optimistic Locking/CAS, Checkout Lock, partial unique OPEN/table, unique invoice order/checkout, atomic occupy/release và idempotency cơ bản. Compensation chỉ khi xác định chắc chắn an toàn; invoice đã commit không bị tự rollback và không thu tiền lần nữa. Không có Recovery Worker, keyed mutex, lease, fencing, tombstone, distributed lock hoặc bảng thay thế để phục hồi.

## Contract thay đổi cần các repo triển khai cùng nhau sau này

- POST /api/orders bắt buộc body orderId/tableId, không Idempotency-Key header. Replay cùng identity trả Order hiện tại trước occupy, kể cả terminal.
- POST cancel không Idempotency-Key riêng; replay CANCELLED không thực hiện hành vi hủy mới.
- Checkout giữ header Idempotency-Key=checkoutId. Invoice có checkoutId; replay so orderId/staffId/paymentMethod/expectedTotal, không kiểm tra lại expectedOrderVersion cũ hoặc tự chạy mark-paid/release.
- Bỏ GET /api/billing/checkouts/{id} và Checkout progress DTO. CHECKOUT_IN_PROGRESS/INVALID_CHECKOUT_ID vẫn dùng cho khóa thanh toán; không phải trạng thái tiến độ.
- Nếu invoice đã ghi nhưng downstream lỗi, trả DEPENDENCY_UNAVAILABLE với error.details.paymentRecorded=true, invoiceId/orderId/checkoutId, manualReconciliationRequired=true. Timeout commit chưa rõ không được coi là chưa thanh toán. Cần đối soát thủ công khi không đủ chắc chắn.
- API doanh thu dùng 500 REVENUE_OVERFLOW khi giá trị số đầu ra vượt Number.MAX_SAFE_INTEGER; không trả chuỗi hoặc số làm tròn.

Đây là thay đổi contract đã được yêu cầu ở bước tài liệu; chưa có mã nguồn provider/consumer để sửa. Không thêm endpoint hoặc chức năng quản trị phục hồi.

## Các phần giữ nguyên

Microservices, Polyrepo DUT-KTPM (7 repositories clone ngang hàng), 5 Neon Projects, TLS/DATABASE_URL riêng, TypeORM Migration/synchronize: false, Docker Compose mặc định 7 containers và PostgreSQL Docker dự phòng. ProductCategory DRINK/CAKE/SNACK; không Domain BaseEntity, ORM base chỉ Infrastructure khi cần; phân tầng DTO/repository/gateway giữ nguyên. DDD, State Pattern OPEN/PAID/CANCELLED và toàn bộ dòng BR cốt lõi giữ nguyên. Tổng vẫn 33 FR, 23 UC chính.

## Giới hạn MVP đã chấp nhận

Không bảo đảm tự động phục hồi hoặc nhất quán tuyệt đối khi partial failure, process crash hay delayed request. DB persistence sau restart chỉ giữ dữ liệu đã commit; không chứng minh bước HTTP còn dở đã hoàn tất. Invoice replay xác nhận thanh toán đã ghi nhận, không chứng minh Order/Table đã đồng bộ sau lỗi trước đó. Những trường hợp này có thể cần đối soát thủ công. Không còn mục chờ nhóm chọn cơ chế phục hồi; việc loại bỏ cơ chế đó là quyết định cuối cùng.

## Danh sách file đã thay đổi

Đường dẫn dưới đây tính từ repository infrastructure:

- [AGENTS.md](../AGENTS.md)
- [README.md](../README.md)
- [docs/api-doc/README.md](api-doc/README.md)
- [docs/api-doc/api_conventions.md](api-doc/api_conventions.md)
- [docs/api-doc/billing_api.md](api-doc/billing_api.md)
- [docs/api-doc/integration_flows.md](api-doc/integration_flows.md)
- [docs/api-doc/menu_api.md](api-doc/menu_api.md)
- [docs/api-doc/openapi/billing.openapi.yaml](api-doc/openapi/billing.openapi.yaml)
- [docs/api-doc/openapi/menu.openapi.yaml](api-doc/openapi/menu.openapi.yaml)
- [docs/api-doc/openapi/order.openapi.yaml](api-doc/openapi/order.openapi.yaml)
- [docs/api-doc/openapi/table.openapi.yaml](api-doc/openapi/table.openapi.yaml)
- [docs/api-doc/openapi/user.openapi.yaml](api-doc/openapi/user.openapi.yaml)
- [docs/api-doc/order_api.md](api-doc/order_api.md)
- [docs/api-doc/table_api.md](api-doc/table_api.md)
- [docs/api-doc/user_api.md](api-doc/user_api.md)
- [docs/architecture_review.md](architecture_review.md)
- [docs/clean-architecture/clean_architecture_design.md](clean-architecture/clean_architecture_design.md)
- [docs/clean-architecture/project_structure.md](clean-architecture/project_structure.md)
- [docs/db-design/database_diagrams.md](db-design/database_diagrams.md)
- [docs/db-design/database_overview.md](db-design/database_overview.md)
- [docs/db-design/database_schema.md](db-design/database_schema.md)
- [docs/db-design/database_schema.sql](db-design/database_schema.sql)
- [docs/domain-model-design/class_diagrams.md](domain-model-design/class_diagrams.md)
- [docs/domain-model-design/domain_models.md](domain-model-design/domain_models.md)
- [docs/microservices-design/data_consistency.md](microservices-design/data_consistency.md)
- [docs/microservices-design/deployment_design.md](microservices-design/deployment_design.md)
- [docs/microservices-design/interservice_communication.md](microservices-design/interservice_communication.md)
- [docs/microservices-design/microservices_architecture.md](microservices-design/microservices_architecture.md)
- [docs/project_structure.md](project_structure.md)
- [docs/requirements/business_rules.md](requirements/business_rules.md)
- [docs/requirements/non_functional_requirements.md](requirements/non_functional_requirements.md)
- [docs/requirements/tongquan.md](requirements/tongquan.md)
- [docs/state-pattern-design/order_state_implementation.md](state-pattern-design/order_state_implementation.md)
- [docs/state-pattern-design/state_pattern_design.md](state-pattern-design/state_pattern_design.md)
- [docs/strategic_ddd/context_mapping.md](strategic_ddd/context_mapping.md)
- [docs/use_cases/use_case_specifications.md](use_cases/use_case_specifications.md)

Ngoài repository: AGENTS.md cấp workspace được bổ sung phạm vi MVP mới để tránh hướng dẫn mâu thuẫn. Không sửa source, cấu hình deployment hoặc tạo migration.

## Kiểm tra tài liệu

- Năm OpenAPI parse được; 39 endpoint còn lại khớp tài liệu Markdown. Các tham chiếu schema có đích; không có response 202 hoặc API tiến độ. Đối chiếu 96 ví dụ YAML trong Markdown khớp chính xác schema/parameters của OpenAPI.
- Ajv kiểm tra request schema; cả 6 PATCH từ chối {}; create bắt buộc orderId/tableId; checkout bắt buộc Idempotency-Key và trả Invoice.
- Response doanh thu chấp nhận MAX_SAFE_INTEGER, từ chối số lớn hơn hoặc dạng chuỗi; contract có mã HTTP 500 REVENUE_OVERFLOW. Đây là kiểm tra schema, không phải đã chạy code tính doanh thu.
- Đối chiếu initialization phát hiện và đã xóa một khai báo checkout_id trùng trong invoices ở SQL/Markdown/ERD. DDL tham chiếu có 6 bảng/1 FK, invoice unique checkout/order và partial unique OPEN/table còn nguyên. DDL trong Markdown khớp từng khối SQL; ERD khớp đầy đủ cột của cả sáu bảng.
- Các dòng Business Rules cốt lõi không thay đổi; kiểm tra liên kết Markdown nội bộ, code fences và các định nghĩa đã bỏ.
- Chưa chạy PostgreSQL/Neon/backend hoặc render sơ đồ Mermaid/PlantUML; không tuyên bố API/migration runtime đã kiểm thử.
