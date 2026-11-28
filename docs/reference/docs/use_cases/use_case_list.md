# CSMS — Use Case List

## 1. Actors

- **Manager:** quản lý nhân viên, thực đơn, bàn, tra cứu đơn và doanh thu.
- **Staff:** xem thực đơn, quản lý bàn trong ca, gọi món, chỉnh sửa/hủy đơn và thanh toán.

Customer không trực tiếp dùng website. Hệ thống không phải actor của chính nó. Hành vi tự động được mô tả trong các use case.

## 2. Danh sách 23 Use Case

### User Management

| ID | Use Case | Actor | FR liên quan |
|---|---|---|---|
| UC-U01 | Đăng nhập | Manager, Staff | FR-U01 |
| UC-U02 | Đăng xuất | Manager, Staff | FR-U02 |
| UC-U03 | Xem danh sách nhân viên | Manager | FR-U03 |
| UC-U04 | Tạo tài khoản nhân viên | Manager | FR-U04 |
| UC-U05 | Cập nhật thông tin và vai trò nhân viên | Manager | FR-U05, FR-U07 |
| UC-U06 | Khóa hoặc mở khóa tài khoản | Manager | FR-U06 |

### Menu Management

| ID | Use Case | Actor | FR liên quan |
|---|---|---|---|
| UC-M01 | Xem và tìm kiếm thực đơn | Manager, Staff | FR-M01, FR-M02 |
| UC-M02 | Thêm sản phẩm | Manager | FR-M03 |
| UC-M03 | Cập nhật thông tin sản phẩm | Manager | FR-M04 |
| UC-M04 | Thay đổi trạng thái bán | Manager | FR-M05 |

UC-M05 quản lý danh mục đã được loại bỏ; danh mục cố định DRINK, CAKE, SNACK được chọn trong UC-M02/UC-M03. Không đánh số lại các UC khác.

### Table Management

| ID | Use Case | Actor | FR liên quan |
|---|---|---|---|
| UC-T01 | Xem danh sách và trạng thái bàn | Manager, Staff | FR-T01 |
| UC-T02 | Thêm bàn | Manager | FR-T02 |
| UC-T03 | Cập nhật thông tin bàn | Manager, Staff | FR-T03 |
| UC-T04 | Ngừng sử dụng hoặc mở lại bàn | Manager, Staff | FR-T04 |

### Order Management

| ID | Use Case | Actor | FR liên quan |
|---|---|---|---|
| UC-O01 | Tạo đơn hàng tại bàn | Staff | FR-O01, FR-T05 |
| UC-O02 | Chỉnh sửa danh sách món | Staff | FR-O02, FR-O03, FR-O04 |
| UC-O03 | Xem đơn hàng đang hoạt động | Manager, Staff | FR-O05 |
| UC-O04 | Hủy đơn hàng | Staff | FR-O06, FR-T06 |
| UC-O05 | Xem chi tiết và lịch sử đơn hàng | Manager, Staff | FR-O07 |

### Billing Management

| ID | Use Case | Actor | FR liên quan |
|---|---|---|---|
| UC-B01 | Xem thông tin thanh toán | Staff | FR-B01, FR-B02 |
| UC-B02 | Thanh toán đơn hàng | Staff | FR-B02, FR-B03, FR-B04, FR-B05, FR-O08, FR-T06 |
| UC-B03 | Xem lịch sử hóa đơn | Manager | FR-B06 |
| UC-B04 | Xem doanh thu theo ngày | Manager | FR-B07 |

## 3. Use Case phụ tùy chọn

| ID | Hành vi | Được include bởi |
|---|---|---|
| UC-S01 | Chiếm dụng bàn | UC-O01 |
| UC-S02 | Giải phóng bàn | UC-O04, UC-B02 |
| UC-S03 | Tính tổng tiền | UC-B01, UC-B02 |
| UC-S04 | Tạo hóa đơn | UC-B02 |
| UC-S05 | Xác nhận đơn đã thanh toán | UC-B02 |

Các hành vi phụ không tính vào 23 use case chính; có thể chỉ mô tả bằng các bước trong đặc tả.

## 4. Use Case trọng tâm kiến trúc

| ID | Service liên quan | Trọng tâm |
|---|---|---|
| UC-O01 | Order, Table | Một đơn OPEN trên mỗi bàn |
| UC-O02 | Order, Menu | DDD, State Pattern, lưu đơn giá |
| UC-O04 | Order, Table | Hủy đơn và giải phóng bàn |
| UC-B02 | Billing, Order, Table | Chống trùng hóa đơn, nhất quán dữ liệu |

Tham chiếu: [FR](../requirements/functional_requirements.md), [BR](../requirements/business_rules.md), [Đặc tả](use_case_specifications.md), [Sơ đồ](use_case_diagrams.md).
