# CSMS — Functional Requirements (Yêu cầu chức năng)

Các yêu cầu được nhóm theo 5 miền nghiệp vụ dự kiến. Hai vai trò người dùng là Manager và Staff. “Hệ thống” chỉ hành vi tự động, không phải tác nhân đăng nhập. Các mã FR-O đã được đánh số lại theo phạm vi Order Management tinh giản.

## 1. User Management — User Service

| ID | Yêu cầu chức năng | Actor |
|---|---|---|
| FR-U01 | Đăng nhập hệ thống. | Manager, Staff |
| FR-U02 | Đăng xuất hệ thống. | Manager, Staff |
| FR-U03 | Xem danh sách nhân viên. | Manager |
| FR-U04 | Tạo tài khoản nhân viên. | Manager |
| FR-U05 | Cập nhật thông tin nhân viên. | Manager |
| FR-U06 | Khóa hoặc mở khóa tài khoản. | Manager |
| FR-U07 | Phân quyền theo vai trò. | Manager |

Thông tin cơ bản: mã nhân viên, họ tên, tên đăng nhập, mật khẩu (lưu dưới dạng hash), vai trò và trạng thái hoạt động. Không đăng ký công khai hoặc đăng nhập qua bên thứ ba.

## 2. Menu Management — Menu Service

| ID | Yêu cầu chức năng | Actor |
|---|---|---|
| FR-M01 | Xem danh sách sản phẩm. | Manager, Staff |
| FR-M02 | Tìm kiếm sản phẩm. | Manager, Staff |
| FR-M03 | Thêm sản phẩm. | Manager |
| FR-M04 | Cập nhật thông tin và giá sản phẩm. | Manager |
| FR-M05 | Ngừng bán hoặc mở bán sản phẩm. | Manager |

Danh mục sản phẩm chỉ gồm DRINK, CAKE, SNACK; chọn khi tạo/sửa sản phẩm, không có chức năng CRUD danh mục. FR-M06 được loại bỏ, không tái sử dụng mã; các FR khác giữ nguyên.

Thông tin cơ bản: mã món, tên, danh mục, giá bán, mô tả, trạng thái kinh doanh; ảnh là tùy chọn. Không quản lý size, topping hoặc công thức pha chế.

## 3. Table Management — Table Service

| ID | Yêu cầu chức năng | Actor |
|---|---|---|
| FR-T01 | Xem danh sách và trạng thái bàn. | Manager, Staff |
| FR-T02 | Thêm bàn. | Manager |
| FR-T03 | Cập nhật thông tin bàn. | Manager, Staff |
| FR-T04 | Ngừng sử dụng hoặc mở lại bàn. | Manager, Staff |
| FR-T05 | Cập nhật bàn thành OCCUPIED khi tạo đơn thành công. | Hệ thống |
| FR-T06 | Giải phóng bàn về AVAILABLE khi đơn được thanh toán hoặc hủy thành công. | Hệ thống |

Trạng thái bàn: AVAILABLE (trống), OCCUPIED (có đơn hoạt động), INACTIVE (ngừng sử dụng). Không đặt bàn trước, ghép bàn hoặc chuyển bàn.

## 4. Order Management — Order Service

| ID | Yêu cầu chức năng | Actor |
|---|---|---|
| FR-O01 | Tạo đơn hàng tại bàn. | Staff |
| FR-O02 | Thêm sản phẩm, bao gồm món gọi thêm, vào đơn hàng OPEN. | Staff |
| FR-O03 | Cập nhật số lượng sản phẩm trong đơn OPEN. | Staff |
| FR-O04 | Xóa sản phẩm khỏi đơn OPEN. | Staff |
| FR-O05 | Xem đơn hàng đang hoạt động. | Manager, Staff |
| FR-O06 | Hủy đơn hàng OPEN. | Staff |
| FR-O07 | Xem chi tiết và lịch sử đơn hàng. | Manager, Staff |
| FR-O08 | Xác nhận đơn hàng đã thanh toán thông qua Billing Service. | Hệ thống |

Trạng thái đơn: OPEN (đang hoạt động), PAID (đã thanh toán), CANCELLED (đã hủy). Khách đến sau hoặc gọi thêm món được ghi nhận vào đơn OPEN hiện tại của bàn. Không gửi đơn cho bộ phận pha chế, theo dõi tiến độ pha chế hoặc xác nhận phục vụ.

## 5. Billing Management — Billing Service

| ID | Yêu cầu chức năng | Actor |
|---|---|---|
| FR-B01 | Xem thông tin thanh toán của đơn hàng. | Staff |
| FR-B02 | Tính tổng giá trị đơn hàng dựa trên giá và số lượng đã ghi nhận. | Hệ thống |
| FR-B03 | Lựa chọn phương thức thanh toán. | Staff |
| FR-B04 | Xác nhận đã nhận thanh toán. | Staff |
| FR-B05 | Tạo hóa đơn nội bộ khi thanh toán thành công. | Hệ thống |
| FR-B06 | Xem lịch sử hóa đơn. | Manager |
| FR-B07 | Thống kê doanh thu theo ngày. | Manager |

Phương thức thanh toán: CASH (tiền mặt), BANK_TRANSFER (chuyển khoản). Staff xác nhận thủ công; không tích hợp ngân hàng hoặc cổng thanh toán. Không giảm giá, thuế riêng, phụ phí hoặc chia hóa đơn.

**Tổng cộng: 33 yêu cầu chức năng.**

Tham chiếu: [Tổng quan và MVP](tongquan.md) · [Business Rules](business_rules.md) · [Non-functional Requirements](non_functional_requirements.md).
