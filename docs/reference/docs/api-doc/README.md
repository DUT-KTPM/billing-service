# CSMS — API Contract chính thức (MVP)

Nguồn chính thức: DUT-KTPM/infrastructure, docs/api-doc/. Markdown mô tả ý nghĩa nghiệp vụ và giới hạn; OpenAPI 3.0.3 mô tả endpoint/schema/HTTP. Hai phần phải đồng bộ; ví dụ code không thay hợp đồng. Chưa triển khai mã nguồn.

| Service | Markdown | OpenAPI |
|---|---|---|
| user | [user_api.md](user_api.md) | [user.openapi.yaml](openapi/user.openapi.yaml) |
| menu | [menu_api.md](menu_api.md) | [menu.openapi.yaml](openapi/menu.openapi.yaml) |
| table | [table_api.md](table_api.md) | [table.openapi.yaml](openapi/table.openapi.yaml) |
| order | [order_api.md](order_api.md) | [order.openapi.yaml](openapi/order.openapi.yaml) |
| billing | [billing_api.md](billing_api.md) | [billing.openapi.yaml](openapi/billing.openapi.yaml) |

Đọc [quy ước](api_conventions.md), [luồng đồng bộ](integration_flows.md), [Data Consistency](../microservices-design/data_consistency.md), [vị trí file Clean Architecture](../clean-architecture/project_structure.md). Mỗi repo cần bản tài liệu liên quan đọc được trong workspace hoặc snapshot ghi commit nguồn. Chỉ infrastructure quản lý contract chính thức.

## Các quyết định đã chốt

- Client-side logout; JWT RS256 30 phút; password tối thiểu 8 ký tự; pagination page=1/limit=20/max=100.
- Chỉ 6 bảng: users, products, tables, orders, order_items, invoices. Category cố định DRINK/CAKE/SNACK; không CRUD danh mục hoặc Domain BaseEntity.
- Create Order nhận orderId ổn định từ client, không dùng header idempotency riêng. Checkout dùng Idempotency-Key=checkoutId, lưu invoices.checkout_id UNIQUE và order_id UNIQUE. Không lưu payload/tiến độ xử lý riêng.
- Billing gọi REST đồng bộ; replay checkout trả invoice hiện có và không tự thực hiện các bước còn thiếu. Bỏ API xem tiến độ checkout, các DTO/trạng thái/mã lỗi chỉ phục vụ tiến độ, và phản hồi 202.
- Doanh thu trả JSON integer; kiểm tra overflow trước Number conversion; vượt giới hạn trả 500 REVENUE_OVERFLOW.
- PATCH cập nhật User/Product/Table có minProperties: 1, additionalProperties: false; gửi {} hoặc trường lạ bị từ chối.

## Giới hạn MVP

Không bảo đảm tự động phục hồi hoặc nhất quán tuyệt đối khi partial failure, process crash hay delayed request. Không tự mở khóa theo timeout hoặc tự rollback invoice đã commit. Invoice đã ghi nhưng Order/Table chưa cập nhật có thể cần đối soát thủ công. Lỗi sau invoice commit phải chỉ rõ paymentRecorded=true và thông tin invoice; không yêu cầu thu tiền lần nữa. Không bổ sung bảng hoặc API phục hồi.

Các quyết định trên đã được người dùng xác nhận; không còn mục chờ xác nhận logout/pagination hoặc lựa chọn cơ chế phục hồi. NFR và Business Rules tiếp tục áp dụng trong phạm vi MVP đã công bố.

## Project Initialization

Các API nghiệp vụ ở trên vẫn là thiết kế cho bước sau. Runtime hiện chỉ có [technical health endpoint](health_api.md), Swagger /docs và /docs-json trong năm backend. Hợp đồng nghiệp vụ không bị thay đổi; không đánh dấu endpoint nghiệp vụ là đã triển khai.
