# CSMS — Use Case Specifications

## 1. Quy ước chung

Mọi use case được bảo vệ yêu cầu người dùng đã đăng nhập, tài khoản không bị khóa và có đúng quyền. Kiểm tra quyền ở backend. Các postcondition bên dưới mô tả kết quả thành công, không khẳng định các cập nhật liên service là một transaction duy nhất. Cơ chế nhất quán tuân theo [Data Consistency](../microservices-design/data_consistency.md); request/response chính thức tuân theo [API Contract](../api-doc/README.md).

## 2. Đặc tả chi tiết (7 use case)

### UC-U01 — Đăng nhập

| Thuộc tính | Nội dung |
|---|---|
| Actor | Manager, Staff |
| Description | Xác thực người dùng để truy cập hệ thống |
| Trigger | Người dùng chọn đăng nhập |
| Precondition | Đã được cấp tài khoản |
| Postcondition | Được xác thực và truy cập chức năng đúng quyền |
| FR | FR-U01 |
| BR / NFR | BR-U01, BR-U02, BR-U03 |

**Main Flow**

1. Mở trang đăng nhập; hệ thống hiển thị biểu mẫu.
2. Nhập tên đăng nhập và mật khẩu.
3. Hệ thống kiểm tra thông tin và trạng thái tài khoản.
4. Xác thực, xác định vai trò và chuyển đến giao diện phù hợp.

**Alternative Flow**

- Không có luồng thay thế riêng.

**Exception Flow**

- Sai thông tin hoặc tài khoản bị khóa: từ chối đăng nhập.
- Thiếu thông tin: yêu cầu nhập lại.
- Lỗi hệ thống: thông báo phù hợp.

### UC-T04 — Ngừng sử dụng hoặc mở lại bàn

| Thuộc tính | Nội dung |
|---|---|
| Actor | Manager, Staff |
| Description | Thay đổi khả năng sử dụng của bàn |
| Trigger | Chọn thay đổi trạng thái sử dụng |
| Precondition | Bàn tồn tại |
| Postcondition | Bàn chuyển trạng thái hợp lệ |
| FR | FR-T04 |
| BR / NFR | BR-T06, BR-T07 |

**Main Flow**

1. Chọn bàn AVAILABLE.
2. Chọn ngừng sử dụng.
3. Hệ thống kiểm tra trạng thái hiện tại.
4. Chuyển bàn sang INACTIVE và thông báo thành công.

**Alternative Flow**

- Bàn INACTIVE: chọn mở lại, hệ thống chuyển về AVAILABLE.

**Exception Flow**

- Bàn OCCUPIED: từ chối, yêu cầu kết thúc đơn trước.
- Bàn không tồn tại hoặc lỗi hệ thống: thông báo phù hợp.

### UC-O01 — Tạo đơn hàng tại bàn

| Thuộc tính | Nội dung |
|---|---|
| Actor | Staff |
| Description | Tạo đơn hàng mới phục vụ khách tại bàn |
| Trigger | Khách đến và Staff chọn bàn |
| Precondition | Bàn tồn tại, AVAILABLE |
| Postcondition | Đơn OPEN được tạo, bàn OCCUPIED |
| FR | FR-O01, FR-T05 |
| BR / NFR | BR-T02, BR-T03, BR-T04, BR-O01 |

**Main Flow**

1. Staff truy cập danh sách bàn.
2. Hệ thống hiển thị trạng thái từng bàn.
3. Staff chọn bàn AVAILABLE; client sinh orderId UUID ổn định và giữ nguyên khi gửi lại yêu cầu tạo đơn.
4. Hệ thống kiểm tra bàn và bảo đảm không có đơn OPEN khác.
5. Tạo đơn OPEN và cập nhật bàn OCCUPIED.
6. Hiển thị chi tiết đơn; Staff có thể thêm món.

**Alternative Flow**

- Khách đến sau ngồi cùng nhóm đã có đơn OPEN: mở đơn hiện tại và thực hiện UC-O02.

**Exception Flow**

- Bàn OCCUPIED hoặc INACTIVE: từ chối tạo đơn mới.
- Hai Staff cùng tạo đơn: chỉ một yêu cầu được chấp nhận.
- Lỗi service: thông báo thất bại hoặc cần đối soát thủ công, không phát sinh hai đơn OPEN.

### UC-O02 — Chỉnh sửa danh sách món

| Thuộc tính | Nội dung |
|---|---|
| Actor | Staff |
| Description | Thêm, sửa số lượng hoặc xóa món |
| Trigger | Khách gọi món hoặc thay đổi yêu cầu |
| Precondition | Đơn tồn tại và OPEN |
| Postcondition | Danh sách món được cập nhật, đơn vẫn OPEN |
| FR | FR-O02, FR-O03, FR-O04 |
| BR / NFR | BR-M01, BR-M02, BR-M04, BR-O03, BR-O04, BR-O08, BR-O09 |

**Main Flow**

1. Staff mở đơn đang hoạt động.
2. Hệ thống hiển thị danh sách món hiện tại.
3. Staff chọn thêm sản phẩm.
4. Hệ thống hiển thị thực đơn đang mở bán.
5. Staff chọn món và số lượng.
6. Hệ thống xác minh món đang bán.
7. Ghi nhận món, số lượng và đơn giá tại thời điểm thêm.
8. Cập nhật tổng tiền và hiển thị đơn mới nhất.

**Alternative Flow**

- A1: Sửa số lượng: nhập số lượng mới và cập nhật.
- A2: Bỏ món: chọn xóa món và cập nhật.
- A3: Gọi thêm: lặp luồng thêm món trên cùng đơn OPEN.
- A4: Giá thay đổi: giữ giá đã ghi nhận; món gọi thêm dùng giá tại thời điểm thêm.

**Exception Flow**

- E1: Đơn PAID hoặc CANCELLED: từ chối chỉnh sửa.
- E2: Món ngừng bán: từ chối thêm.
- E3: Số lượng không hợp lệ: yêu cầu nhập lại.
- E4: Không xác minh được thông tin món: thông báo lỗi, không thêm dữ liệu chưa xác minh.

Ví dụ: ba cà phê sữa giá 30.000 đồng, gọi thêm hai trà đào giá 35.000 đồng; tổng 160.000 đồng trên cùng đơn OPEN.

### UC-O04 — Hủy đơn hàng

| Thuộc tính | Nội dung |
|---|---|
| Actor | Staff |
| Description | Kết thúc đơn mà không thanh toán |
| Trigger | Staff chọn hủy đơn |
| Precondition | Đơn OPEN |
| Postcondition | Đơn CANCELLED, bàn AVAILABLE, không ghi doanh thu |
| FR | FR-O06, FR-T06 |
| BR / NFR | BR-O05, BR-O06, BR-O07, BR-T05 |

**Main Flow**

1. Mở đơn đang hoạt động và chọn hủy.
2. Hệ thống yêu cầu xác nhận.
3. Staff xác nhận.
4. Hệ thống kiểm tra trạng thái.
5. Chuyển đơn thành CANCELLED.
6. Giải phóng bàn và thông báo thành công.

**Alternative Flow**

- Staff không xác nhận: giữ nguyên đơn OPEN.

**Exception Flow**

- Đơn PAID: từ chối hủy. Đơn đã CANCELLED: request lặp trả đơn hiện tại, không thực hiện hành vi hủy mới và không tăng version; có thể release lại đúng owner.
- Cập nhật bàn thất bại sau khi hủy: Order vẫn CANCELLED, thông báo lỗi và có thể cần đối soát thủ công; không tự tiếp tục sau crash.

Đơn CANCELLED vẫn được lưu để tra cứu lịch sử. Idempotent replay được Application xử lý trước khi gọi Domain cancel(); không thay đổi quy tắc trạng thái kết thúc.

### UC-B02 — Thanh toán đơn hàng

| Thuộc tính | Nội dung |
|---|---|
| Actor | Staff |
| Description | Xác nhận đã nhận tiền và kết thúc đơn |
| Trigger | Khách yêu cầu thanh toán |
| Precondition | Đơn OPEN và có ít nhất một món |
| Postcondition | Hóa đơn được tạo, đơn PAID, bàn AVAILABLE |
| FR | FR-B02, FR-B03, FR-B04, FR-B05, FR-O08, FR-T06 |
| BR / NFR | BR-B01 đến BR-B07, BR-O02, BR-T05; NFR-R02, NFR-R03, NFR-R04 |

**Main Flow**

1. Staff chọn đơn cần thanh toán.
2. Hệ thống hiển thị danh sách món và tổng tiền.
3. Staff chọn phương thức thanh toán.
4. Staff nhận tiền mặt hoặc kiểm tra chuyển khoản.
5. Staff xác nhận đã nhận thanh toán.
6. Hệ thống kiểm tra idempotency bằng checkoutId; nếu invoice đã tồn tại và dữ liệu khớp thì trả lại invoice, không thực hiện thanh toán mới. Với yêu cầu mới, khóa đơn, kiểm tra snapshot/version/tổng tiền và thông tin thanh toán.
7. Ghi nhận thanh toán và tạo hóa đơn nội bộ.
8. Cập nhật đơn thành PAID.
9. Cập nhật bàn thành AVAILABLE.
10. Hiển thị kết quả thanh toán. Nếu có partial failure/process crash/delayed request, có thể cần đối soát thủ công; hệ thống không tự phục hồi sau restart.

**Alternative Flow**

- A1: Tiền mặt: chọn CASH và xác nhận đã nhận tiền.
- A2: Chuyển khoản: chọn BANK_TRANSFER, kiểm tra thủ công và xác nhận.
- A3: Khách chưa muốn thanh toán: thoát trước khi xác nhận; đơn vẫn OPEN.

**Exception Flow**

- E1: Đơn không có món: từ chối thanh toán.
- E2: Đơn CANCELLED: từ chối thanh toán.
- E3: Đơn đã thanh toán: không tạo hóa đơn mới.
- E4: Xác nhận nhiều lần: không ghi nhận trùng.
- E5: Nội dung đơn thay đổi trước khi xác nhận: hiển thị lại tổng tiền để Staff kiểm tra.
- E6: Hóa đơn đã tạo nhưng cập nhật đơn hoặc bàn thất bại: báo đã ghi nhận thanh toán và cần đối soát thủ công; không thu tiền lần hai hoặc tự rollback. Retry cùng checkoutId chỉ trả invoice hiện có.

Thanh toán thủ công, không tích hợp ngân hàng. Cần xử lý nhất quán giữa Billing, Order và Table; không được giả định một transaction database xuyên ba service.

### UC-B04 — Xem doanh thu theo ngày

| Thuộc tính | Nội dung |
|---|---|
| Actor | Manager |
| Description | Theo dõi doanh thu của quán |
| Trigger | Manager truy cập thống kê |
| Precondition | Manager đã đăng nhập |
| Postcondition | Hiển thị doanh thu theo ngày được chọn |
| FR | FR-B07 |
| BR / NFR | BR-B03, BR-B05 |

**Main Flow**

1. Truy cập thống kê doanh thu.
2. Chọn ngày cần xem.
3. Hệ thống truy vấn hóa đơn thanh toán thành công trong ngày.
4. Tính tổng doanh thu.
5. Hiển thị kết quả.

**Alternative Flow**

- Không có hóa đơn: hiển thị doanh thu bằng 0.

**Exception Flow**

- Không truy vấn được dữ liệu: thông báo lỗi phù hợp.

## 3. Đặc tả rút gọn (16 use case)

| ID | Actor | Luồng chính | Ngoại lệ / tình huống khác |
|---|---|---|---|
| UC-U02 — Đăng xuất | Manager, Staff | Chọn đăng xuất → xóa token ở client, không thu hồi JWT đã cấp trước expiry | Phiên đã hết hạn |
| UC-U03 — Xem danh sách nhân viên | Manager | Truy cập danh sách nhân viên → hiển thị dữ liệu | Không có quyền |
| UC-U04 — Tạo tài khoản nhân viên | Manager | Nhập thông tin → kiểm tra → tạo tài khoản | Trùng tên đăng nhập |
| UC-U05 — Cập nhật thông tin và vai trò nhân viên | Manager | Chọn nhân viên → sửa thông tin hoặc vai trò → lưu | Dữ liệu không hợp lệ |
| UC-U06 — Khóa hoặc mở khóa tài khoản | Manager | Chọn tài khoản → khóa hoặc mở khóa | Tài khoản không tồn tại |
| UC-M01 — Xem và tìm kiếm thực đơn | Manager, Staff | Truy cập thực đơn → xem hoặc tìm kiếm | Không có kết quả |
| UC-M02 — Thêm sản phẩm | Manager | Nhập thông tin sản phẩm, chọn DRINK/CAKE/SNACK → kiểm tra → lưu | Giá không hợp lệ |
| UC-M03 — Cập nhật thông tin sản phẩm | Manager | Chọn sản phẩm → cập nhật thông tin/danh mục cố định → lưu | Món không tồn tại |
| UC-M04 — Thay đổi trạng thái bán | Manager | Chọn món → thay đổi trạng thái bán | Món không tồn tại |
| UC-T01 — Xem danh sách và trạng thái bàn | Manager, Staff | Truy cập danh sách bàn → xem trạng thái | Không tải được dữ liệu |
| UC-T02 — Thêm bàn | Manager | Nhập thông tin bàn → kiểm tra → tạo bàn | Trùng mã bàn |
| UC-T03 — Cập nhật thông tin bàn | Manager, Staff | Chọn bàn → sửa thông tin → lưu | Bàn không tồn tại |
| UC-O03 — Xem đơn hàng đang hoạt động | Manager, Staff | Truy cập danh sách đơn OPEN → xem kết quả | Không có đơn đang hoạt động |
| UC-O05 — Xem chi tiết và lịch sử đơn hàng | Manager, Staff | Xem lịch sử → chọn đơn → xem chi tiết | Đơn không tồn tại |
| UC-B01 — Xem thông tin thanh toán | Staff | Chọn đơn → lấy danh sách món → tính tổng tiền | Đơn không đủ điều kiện thanh toán |
| UC-B03 — Xem lịch sử hóa đơn | Manager | Truy cập lịch sử hóa đơn → xem chi tiết | Không có hóa đơn |

## 4. Traceability minh họa

| Cấp độ | Tham chiếu |
|---|---|
| Functional Requirement | FR-O02 — thêm món vào đơn OPEN |
| Business Rule | BR-O04, BR-O09 — chỉ sửa đơn OPEN và dùng đơn hiện tại |
| Use Case | UC-O02 |
| Domain Model (dự kiến) | Order, OrderItem |
| State Pattern (dự kiến) | OpenState, addItem() |
| Test Case (dự kiến) | TC-O02 — thêm thành công khi OPEN, từ chối khi PAID |

Tham chiếu: [Danh sách use case](use_case_list.md), [Sơ đồ](use_case_diagrams.md), [FR](../requirements/functional_requirements.md), [BR](../requirements/business_rules.md), [NFR](../requirements/non_functional_requirements.md).
