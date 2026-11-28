# CSMS — Business Rules (Quy tắc nghiệp vụ)

## 1. User Management

| ID | Quy tắc |
|---|---|
| BR-U01 | Tên đăng nhập phải duy nhất. |
| BR-U02 | Tài khoản bị khóa không được sử dụng các chức năng được bảo vệ. |
| BR-U03 | Người dùng chỉ được thực hiện chức năng thuộc quyền hạn của mình. Hệ thống chỉ có hai vai trò Manager và Staff. |
| BR-U04 | Chỉ Manager được quản lý tài khoản nhân viên và phân quyền. |

## 2. Menu Management

| ID | Quy tắc |
|---|---|
| BR-M01 | Giá bán sản phẩm phải lớn hơn 0. |
| BR-M02 | Sản phẩm ngừng bán không được thêm vào đơn hàng, kể cả đơn OPEN đang có sẵn. |
| BR-M03 | Không xóa sản phẩm theo cách làm mất lịch sử đơn hàng đã ghi nhận. |
| BR-M04 | Thay đổi giá thực đơn không làm thay đổi đơn giá đã ghi nhận trong đơn hàng. |

Ví dụ: khách gọi cà phê sữa giá 30.000 đồng; sau đó quản lý đổi giá thành 35.000 đồng. Món đã ghi nhận vẫn được tính theo giá 30.000 đồng.

## 3. Table Management

| ID | Quy tắc |
|---|---|
| BR-T01 | Mỗi bàn có mã định danh duy nhất. |
| BR-T02 | Mỗi bàn chỉ có tối đa một đơn hàng OPEN tại một thời điểm. |
| BR-T03 | Chỉ bàn AVAILABLE được phép tạo đơn mới. |
| BR-T04 | Khi tạo đơn thành công, bàn chuyển sang OCCUPIED. |
| BR-T05 | Khi đơn được thanh toán hoặc hủy thành công, bàn trở về AVAILABLE. |
| BR-T06 | Không được ngừng sử dụng bàn đang OCCUPIED. |
| BR-T07 | Manager được thêm bàn; Manager và Staff đều được cập nhật thông tin, ngừng sử dụng hoặc mở lại bàn. |

### Chuyển đổi trạng thái bàn

| Hiện tại | Hành động | Tiếp theo |
|---|---|---|
| AVAILABLE | Tạo đơn hàng thành công | OCCUPIED |
| AVAILABLE | Ngừng sử dụng | INACTIVE |
| OCCUPIED | Thanh toán hoặc hủy đơn thành công | AVAILABLE |
| INACTIVE | Mở lại bàn | AVAILABLE |

Không được tùy ý chỉnh trạng thái bàn để bỏ qua quy trình đơn hàng.

## 4. Order Management

| ID | Quy tắc |
|---|---|
| BR-O01 | Một đơn hàng phải gắn với một bàn hợp lệ. |
| BR-O02 | Đơn phải có ít nhất một món trước khi thanh toán. |
| BR-O03 | Số lượng của mỗi món trong đơn phải là số nguyên dương. |
| BR-O04 | Chỉ đơn OPEN được thêm món, sửa số lượng hoặc xóa món. |
| BR-O05 | Chỉ đơn OPEN được hủy. |
| BR-O06 | Đơn hàng phải tuân thủ các chuyển đổi trạng thái hợp lệ. |
| BR-O07 | Đơn PAID hoặc CANCELLED không được chỉnh sửa, hủy lại hay thanh toán lại. |
| BR-O08 | Giá món được ghi nhận tại thời điểm thêm món vào đơn và không bị thay đổi hồi tố theo thực đơn. |
| BR-O09 | Khi khách gọi thêm món hoặc có khách đến sau cùng bàn, Staff bổ sung món vào đơn OPEN hiện tại thay vì tạo đơn mới. |

### Trạng thái đơn hàng (đầu vào cho State Pattern)

- OPEN: đơn đang hoạt động, cho phép thay đổi danh sách món.
- PAID: đơn đã thanh toán, trạng thái kết thúc.
- CANCELLED: đơn đã hủy, trạng thái kết thúc.

### Ma trận chuyển đổi trạng thái

| Hiện tại | Hành động | Tiếp theo |
|---|---|---|
| Chưa có đơn | Tạo đơn tại bàn AVAILABLE | OPEN |
| OPEN | Thêm món, cập nhật số lượng, xóa món | OPEN |
| OPEN | Xác nhận thanh toán thành công (đơn có ít nhất một món) | PAID |
| OPEN | Hủy đơn | CANCELLED |
| PAID | Xem chi tiết/lịch sử | PAID |
| CANCELLED | Xem chi tiết/lịch sử | CANCELLED |

Mọi chuyển đổi trạng thái không được liệt kê đều phải bị từ chối. Không theo dõi tiến độ pha chế hoặc phục vụ; Staff tự chịu trách nhiệm quyết định sửa, xóa món hoặc hủy đơn trong thực tế.

Ví dụ: ba khách gọi ba cà phê sữa giá 30.000 đồng/món, sau đó hai người bạn đến gọi hai trà đào giá 35.000 đồng/món. Cả năm món được ghi nhận vào cùng một đơn OPEN, tổng tiền là 160.000 đồng; khi thanh toán thành công, đơn chuyển PAID và bàn trở về AVAILABLE.

## 5. Billing Management

| ID | Quy tắc |
|---|---|
| BR-B01 | Chỉ đơn OPEN có ít nhất một món mới được thanh toán. Không kiểm tra tiến độ phục vụ. |
| BR-B02 | Mỗi đơn chỉ có tối đa một hóa đơn thanh toán thành công. |
| BR-B03 | Tổng tiền bằng tổng tích đơn giá đã ghi nhận và số lượng của từng món trong đơn. |
| BR-B04 | Hóa đơn đã thanh toán không được sửa hoặc xóa. |
| BR-B05 | Chỉ hóa đơn thanh toán thành công được tính vào doanh thu. |
| BR-B06 | Thanh toán thành công phải dẫn đến cập nhật đơn sang PAID và giải phóng bàn về AVAILABLE. |
| BR-B07 | Phương thức thanh toán chỉ gồm CASH và BANK_TRANSFER; Staff xác nhận đã nhận tiền thủ công. |

Công thức: `Total = Σ(UnitPrice_i × Quantity_i)`.

## 6. Các quyết định nghiệp vụ đã thống nhất theo phương án tinh giản

| Nội dung | Phương án |
|---|---|
| Gọi thêm món | Cho phép khi đơn OPEN. |
| Số đơn đang hoạt động mỗi bàn | Tối đa một. |
| Thanh toán trước khi phục vụ | Cho phép; không theo dõi tiến độ phục vụ. |
| Hủy đơn | Cho phép khi OPEN. |
| Mua mang đi | Không hỗ trợ. |
| Cập nhật thời gian thực | Không yêu cầu; tải lại dữ liệu hoặc polling API khi cần. |

Cơ chế bảo đảm nhất quán khi có yêu cầu đồng thời/lỗi liên service tuân theo [Data Consistency](../microservices-design/data_consistency.md) và [API Contract](../api-doc/README.md); xem thêm [Non-functional Requirements](non_functional_requirements.md). Các BR và mã BR giữ nguyên; Product được gọi thống nhất là sản phẩm.

Các postcondition liên service mô tả luồng thành công. MVP không bảo đảm tự động phục hồi hoặc nhất quán tuyệt đối khi partial failure, process crash, delayed request; các trường hợp này có thể cần đối soát thủ công theo NFR-R04. Không thay đổi bất biến giá, trạng thái, quyền hay invoice.
