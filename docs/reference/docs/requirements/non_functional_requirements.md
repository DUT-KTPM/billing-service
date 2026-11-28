# CSMS — Non-functional Requirements (Yêu cầu phi chức năng)

Phạm vi hiện tại giữ lại Security, Maintainability, Deployability, Reliability & Data Consistency và Usability. Performance được tạm loại bỏ theo quyết định của nhóm; không đặt mục tiêu thời gian phản hồi hoặc số người dùng đồng thời ở giai đoạn này.

## 1. Security — Bảo mật

| ID | Yêu cầu |
|---|---|
| NFR-SEC01 | Người dùng phải được xác thực trước khi truy cập các chức năng được bảo vệ. |
| NFR-SEC02 | Hệ thống kiểm tra quyền Manager/Staff ở backend, không chỉ trên giao diện. |
| NFR-SEC03 | Mật khẩu tối thiểu 8 ký tự khi tạo tài khoản, được lưu dưới dạng hash an toàn. |
| NFR-SEC04 | Không lưu mật khẩu hoặc secret trực tiếp trong mã nguồn. |

## 2. Maintainability — Khả năng bảo trì

| ID | Yêu cầu |
|---|---|
| NFR-M01 | Các service có cấu trúc mã nguồn thống nhất theo Clean Architecture. |
| NFR-M02 | Logic nghiệp vụ được tách biệt khỏi framework và database. |
| NFR-M03 | Mỗi service có trách nhiệm và ranh giới dữ liệu rõ ràng theo thiết kế DDD và Microservices. |
| NFR-M04 | Các quy tắc nghiệp vụ quan trọng có Unit Test, đặc biệt là chuyển đổi trạng thái đơn hàng. |

## 3. Deployability — Khả năng triển khai

| ID | Yêu cầu |
|---|---|
| NFR-D01 | Mỗi microservice thuộc một repository riêng trong DUT-KTPM, có thể build thành container riêng; infrastructure quản lý Compose chung. |
| NFR-D02 | Docker Compose mặc định khởi chạy Frontend, Nginx và 5 microservice (7 containers), kết nối 5 Neon Projects độc lập bên ngoài Compose. PostgreSQL Docker chỉ dùng dự phòng khi phát triển/demo offline. |
| NFR-D03 | Dữ liệu Neon không bị mất khi container ứng dụng được khởi động lại thông thường; chế độ PostgreSQL Docker dự phòng giữ dữ liệu bằng persistent volume. |
| NFR-D04 | Mỗi service có DATABASE_URL riêng qua biến môi trường, kết nối Neon bằng TLS; không commit Connection String hoặc thông tin xác thực lên Git. Schema được quản lý bằng TypeORM Migration theo service, synchronize: false. |

## 4. Reliability & Data Consistency — Độ tin cậy và tính nhất quán

| ID | Yêu cầu |
|---|---|
| NFR-R01 | Không tạo trùng đơn OPEN trên cùng một bàn, kể cả khi nhiều nhân viên tạo đơn đồng thời. |
| NFR-R02 | Không tạo trùng hóa đơn khi nhân viên gửi yêu cầu thanh toán nhiều lần. |
| NFR-R03 | Khi service liên quan lỗi, trả thông báo phù hợp; nếu invoice đã commit phải báo đã ghi nhận thanh toán và không yêu cầu thu tiền lần nữa. |
| NFR-R04 | Hỗ trợ retry idempotent cơ bản; partial failure, process crash hoặc delayed request có thể cần đối soát thủ công. Không đảm bảo tự động phục hồi hoặc nhất quán tuyệt đối giữa service. |

### Giới hạn MVP đã chốt

Không có lưu tiến độ xử lý hoặc tự tiếp tục sau restart. DB persistence qua restart chỉ bảo toàn dữ liệu đã commit, không bảo đảm hoàn tất các bước HTTP đang dở. Local transaction, Optimistic Locking, checkout lock, partial unique OPEN/table, UNIQUE invoice theo order_id/checkout_id và atomic occupy/release vẫn bắt buộc. Sau invoice commit không tự rollback hoặc thu tiền lại; compensation chỉ khi xác định chắc chắn an toàn.

Client-side logout; JWT RS256 30 phút; pagination page=1/limit=20/max=100. Doanh thu JSON integer: kiểm tra overflow trước JavaScript Number conversion, trả 500 REVENUE_OVERFLOW khi vượt giới hạn.

## 5. Usability — Khả năng sử dụng

| ID | Yêu cầu |
|---|---|
| NFR-U01 | Giao diện web dễ sử dụng đối với quản lý và nhân viên. |
| NFR-U02 | Trạng thái bàn (AVAILABLE, OCCUPIED, INACTIVE) và đơn hàng (OPEN, PAID, CANCELLED) được phân biệt rõ ràng. |
| NFR-U03 | Các hành động không hợp lệ phải bị vô hiệu hóa trên giao diện hoặc trả về thông báo lỗi; backend luôn kiểm tra quy tắc nghiệp vụ. |

**Tổng cộng: 19 yêu cầu phi chức năng.** Đây là các yêu cầu thiết kế, chưa phải kết quả kiểm thử hoặc cam kết rằng hệ thống đã đạt được các đặc tính trên.

Tham chiếu: [Tổng quan](tongquan.md) · [Functional Requirements](functional_requirements.md) · [Business Rules](business_rules.md).
