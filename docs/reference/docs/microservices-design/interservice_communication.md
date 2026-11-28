# CSMS — Interservice Communication

## 1. Giao tiếp và dependency

Synchronous REST/JSON, phù hợp đồ án 7 ngày. Frontend tải lại/poll dữ liệu nghiệp vụ khi cần; không polling tiến độ checkout. Không bổ sung broker, gRPC hoặc WebSocket.

```mermaid
flowchart TD
  B[Billing Service] -->|Đọc và khóa đơn, mark-paid| O[Order Service]
  B -->|Release| T[Table Service]
  O -->|Product hiện tại| M[Menu Service]
  O -->|Occupy / release| T
```

Mũi tên là hướng gọi API nghiệp vụ, không có vòng phụ thuộc. User cung cấp trạng thái tài khoản/quyền cho các service; các đường xác thực được lược bỏ. Không truy cập database của service khác.

| Caller | Callee | Hành vi | UC |
|---|---|---|---|
| Order | Menu | Tên, giá, trạng thái Product | UC-O02 |
| Order | Table | Occupy/release đúng Order ID | UC-O01, UC-O04 |
| Billing | Order | Read, prepare-checkout, mark-paid; abort chỉ khi an toàn | UC-B01, UC-B02 |
| Billing | Table | Release sau ghi invoice và PAID | UC-B02 |
| Các backend | User | Auth-status; User tự kiểm tra local | UC được bảo vệ |

## 2. Xác thực

JWT RS256 30 phút, xác minh chữ ký/issuer/audience/expiry/sub, kiểm tra role/status hiện tại qua User để tài khoản khóa không tiếp tục truy cập. MANAGER không kế thừa STAFF. Client-side logout, không thu hồi token trước expiry; password tối thiểu 8 ký tự. Internal dùng X-Service-Name/X-Service-Token riêng caller và allowlist theo route. Nginx không expose /internal; không lưu secret trong Git/log.

## 3. Luồng REST và lỗi

Sequence diagram chính thức của tạo đơn, chỉnh sửa, hủy và thanh toán nằm tại [Integration flows](../api-doc/integration_flows.md). Create Order giữ orderId ổn định trong body; Billing nhận Idempotency-Key=checkoutId và lưu vào invoice. Mọi HTTP call nằm ngoài local DB transaction; dùng timeout hữu hạn. Chỉ retry khi thao tác có idempotency cơ bản và kết quả hiểu được, không retry mù hoặc sinh key mới.

Billing điều phối trực tiếp prepare-checkout → ghi invoice → mark-paid → release. Compensation chỉ khi biết chắc an toàn trước invoice; sau invoice commit không rollback thanh toán hoặc thu lần hai. Lỗi sau commit phải có thông tin paymentRecorded và invoice trong error.details để đối soát thủ công. Không có API checkout progress, phản hồi 202 hoặc tự tiếp tục sau restart.

MVP không bảo đảm nhất quán tuyệt đối khi partial failure, process crash hay delayed request. Xem [Data Consistency](data_consistency.md) và [API Contract](../api-doc/README.md) để biết wire format, idempotency và giới hạn.
