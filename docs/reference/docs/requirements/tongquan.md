# Coffee Shop Management System (CSMS) — Tổng quan dự án

## 1. Phát biểu bài toán

Một quán cà phê nhỏ cần quản lý nhân viên, thực đơn, bàn, đơn hàng và thanh toán. Việc ghi chép thủ công dễ gây bỏ sót món, nhầm giá, sai sót khi tính tiền và khó theo dõi tình trạng bàn, lịch sử bán hàng hoặc doanh thu.

Hệ thống CSMS là website quản lý nội bộ giúp nhân viên ghi nhận món khách gọi, bổ sung món vào đơn đang hoạt động, xác nhận thanh toán và giúp quản lý theo dõi hoạt động kinh doanh. Do quy mô nhỏ, một nhân viên có thể đồng thời phục vụ, pha chế và thu ngân; hệ thống không quản lý tiến độ pha chế hoặc phục vụ.

## 2. Mục tiêu hệ thống

### 2.1. Mục tiêu nghiệp vụ

- Quản lý tài khoản nhân viên, thực đơn và bàn.
- Theo dõi tình trạng bàn và đơn hàng đang hoạt động.
- Cho phép khách gọi thêm món vào đơn hiện tại của bàn.
- Hỗ trợ tính tiền, xác nhận thanh toán thủ công và lập hóa đơn nội bộ.
- Theo dõi lịch sử đơn hàng, hóa đơn và doanh thu cơ bản.

### 2.2. Mục tiêu kỹ thuật

- **Polyrepo:** GitHub Organization DUT-KTPM gồm infrastructure, user-service, menu-service, table-service, order-service, billing-service và frontend; clone ngang hàng trong CSMS-workspace. infrastructure sở hữu tài liệu chung, OpenAPI Contract, Nginx và Docker Compose.
- **Microservices:** xây dựng 5 dịch vụ nghiệp vụ độc lập: User, Menu, Table, Order và Billing.
- **DDD:** xác định miền nghiệp vụ, Bounded Context và mô hình domain phù hợp; ưu tiên Tactical DDD ở Order Service.
- **Clean Architecture:** tách logic nghiệp vụ khỏi framework và hạ tầng trong từng service, tránh abstraction không cần thiết.
- **State Pattern:** quản lý hành vi đơn hàng theo các trạng thái OPEN, PAID và CANCELLED tại Order Service.
- **Docker Compose:** mặc định chạy Frontend, Nginx và 5 microservice (7 containers); PostgreSQL Docker chỉ dự phòng khi phát triển hoặc demo offline.
- **Database per Service:** 5 Neon Cloud PostgreSQL Projects độc lập sở hữu lần lượt `neondb` (Project user), `neondb` (Project menu), `neondb` (Project table), `neondb` (Project order), `neondb` (Project billing); mỗi service dùng `DATABASE_URL` riêng qua TLS, TypeORM Migration và `synchronize: false`. Không commit Connection String hoặc thông tin xác thực lên Git.

Nhóm gồm 5 thành viên, thời gian phát triển 7 ngày. Phương án Neon và triển khai mặc định đã được thống nhất trong tài liệu kiến trúc; API Contract chính thức ở docs/api-doc/; thiết kế database tham chiếu ở docs/db-design/, chưa chạy migration. Các quy tắc nghiệp vụ không thay đổi khi chuyển hạ tầng database.

MVP 7 ngày tập trung Design Patterns, DDD, Clean Architecture và Microservices. Chỉ 6 bảng, không lưu tiến độ hoặc tự phục hồi sau crash. Partial failure/delayed request có thể cần đối soát thủ công; các constraint/local transaction và idempotency cơ bản vẫn giữ nguyên. JWT RS256 30 phút, client-side logout, password tối thiểu 8 ký tự, pagination page=1/limit=20/max=100 đã chốt.

## 3. Phạm vi dự án

### 3.1. In Scope

- Đăng nhập, đăng xuất, phân quyền và quản lý tài khoản nhân viên.
- Quản lý sản phẩm, giá và trạng thái bán; chọn danh mục cố định DRINK, CAKE, SNACK, không CRUD danh mục.
- Quản lý bàn và trạng thái bàn.
- Tạo đơn tại bàn; thêm, sửa số lượng, xóa món khi đơn còn OPEN; cho phép gọi thêm món.
- Xem đơn hàng đang hoạt động, hủy đơn, xem chi tiết và lịch sử đơn hàng.
- Tính tiền, xác nhận thanh toán tiền mặt hoặc chuyển khoản thủ công, lập hóa đơn nội bộ.
- Xem lịch sử hóa đơn và thống kê doanh thu theo ngày.

### 3.2. Out of Scope

- Nhiều chi nhánh; quản lý kho, nguyên liệu, nhà cung cấp hoặc lương nhân viên.
- Quản lý bộ phận pha chế, tiến độ pha chế hoặc xác nhận đã phục vụ.
- Đặt bàn trước, ghép/chuyển bàn, mua mang đi, đặt món trực tuyến và giao hàng.
- Tài khoản khách hàng, tích điểm, voucher, khuyến mãi, size và topping.
- Cổng thanh toán trực tuyến, xác minh giao dịch ngân hàng tự động, chia hóa đơn và hóa đơn điện tử chính thức.
- Cập nhật thời gian thực qua WebSocket/SSE; sử dụng tải lại dữ liệu hoặc polling API khi cần.

## 4. Xác định tác nhân

Chỉ có hai tác nhân trực tiếp: **Manager (Quản lý)** và **Staff (Nhân viên)**. Khách hàng không sử dụng website trực tiếp. Staff đảm nhiệm cả phục vụ, pha chế và thu ngân trong thực tế.

| Chức năng | Manager | Staff |
|---|:---:|:---:|
| Đăng nhập, đăng xuất | Có | Có |
| Quản lý tài khoản và phân quyền nhân viên | Có | Không |
| Xem, tìm kiếm thực đơn | Có | Có |
| Quản lý sản phẩm trong thực đơn | Có | Không |
| Xem bàn và trạng thái bàn | Có | Có |
| Thêm bàn | Có | Không |
| Cập nhật thông tin, ngừng sử dụng hoặc mở lại bàn | Có | Có |
| Tạo đơn, thêm/sửa/xóa món, hủy đơn | Không | Có |
| Xem đơn đang hoạt động, chi tiết và lịch sử đơn | Có | Có |
| Xem thông tin thanh toán, xác nhận thanh toán | Không | Có |
| Xem lịch sử hóa đơn và doanh thu | Có | Không |

Các cập nhật trạng thái tự động là trách nhiệm của hệ thống, không phải một vai trò người dùng thứ ba.

## 5. MVP (Minimum Viable Product)

| Mức ưu tiên | Phạm vi |
|---|---|
| Must Have | Đăng nhập, phân quyền; quản lý thực đơn và bàn cơ bản; tạo đơn OPEN; thêm/sửa/xóa món, gọi thêm món, xem đơn đang hoạt động; hủy đơn; tính tiền, xác nhận thanh toán, lập hóa đơn nội bộ và giải phóng bàn. |
| Should Have | Quản lý tài khoản nhân viên, tìm kiếm món, lịch sử đơn hàng và hóa đơn, doanh thu theo ngày. |
| Could Have | Ảnh sản phẩm, biểu đồ doanh thu, thống kê món bán chạy, in hóa đơn nội bộ. |
| Won’t Have | Các chức năng ngoài phạm vi tại mục 3.2. |

### Luồng nghiệp vụ MVP

Staff đăng nhập → chọn bàn AVAILABLE → tạo đơn OPEN, bàn chuyển OCCUPIED → ghi nhận món và bổ sung món khi khách gọi thêm → xác nhận thanh toán → lập hóa đơn → đơn chuyển PAID và bàn trở về AVAILABLE. Nếu đơn bị hủy khi OPEN, đơn chuyển CANCELLED và bàn được giải phóng.

Hệ thống không theo dõi món đã pha chế hoặc phục vụ hay chưa; Staff chịu trách nhiệm quyết định sửa, xóa món hoặc hủy đơn trong thực tế.

## Tài liệu liên quan

- [Functional Requirements](functional_requirements.md)
- [Business Rules](business_rules.md)
- [Non-functional Requirements](non_functional_requirements.md)
