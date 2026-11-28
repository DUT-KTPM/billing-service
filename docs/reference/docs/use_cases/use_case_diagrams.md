# CSMS — Use Case Diagrams

Sơ đồ sử dụng PlantUML. Có thể mở bằng trình hỗ trợ PlantUML để render; các khối mã dưới đây là nguồn sơ đồ, không phải ảnh đã render.

## 1. Sơ đồ tổng quan

```plantuml
@startuml
left to right direction
actor Manager as M
actor Staff as S
rectangle "Coffee Shop Management System" {
  usecase "Đăng nhập / Đăng xuất" as auth
  usecase "Tra cứu thực đơn" as menu
  usecase "Quản lý nhân viên / thực đơn" as admin
  usecase "Xem / Quản lý bàn" as table
  usecase "Tra cứu đơn hàng" as order
  usecase "Hóa đơn / Doanh thu" as report
  usecase "Gọi món / Hủy đơn / Thanh toán" as sale
}
M -- auth
M -- menu
M -- admin
M -- table
M -- order
M -- report
S -- auth
S -- menu
S -- table
S -- order
S -- sale
@enduml
```

Sơ đồ tổng quan nhóm chức năng; quyền chi tiết theo các sơ đồ sau (Staff không có quyền thêm bàn).

## 2. User Management

```plantuml
@startuml
left to right direction
actor Manager as M
actor Staff as S
rectangle "CSMS - User Management" {
  usecase "UC-U01\nĐăng nhập" as U01
  usecase "UC-U02\nĐăng xuất" as U02
  usecase "UC-U03\nXem danh sách nhân viên" as U03
  usecase "UC-U04\nTạo tài khoản nhân viên" as U04
  usecase "UC-U05\nCập nhật thông tin và vai trò nhân viên" as U05
  usecase "UC-U06\nKhóa hoặc mở khóa tài khoản" as U06
}
M -- U01
S -- U01
M -- U02
S -- U02
M -- U03
M -- U04
M -- U05
M -- U06
@enduml
```

## 3. Menu Management

```plantuml
@startuml
left to right direction
actor Manager as M
actor Staff as S
rectangle "CSMS - Menu Management" {
  usecase "UC-M01\nXem và tìm kiếm thực đơn" as M01
  usecase "UC-M02\nThêm sản phẩm" as M02
  usecase "UC-M03\nCập nhật thông tin sản phẩm" as M03
  usecase "UC-M04\nThay đổi trạng thái bán" as M04
}
M -- M01
S -- M01
M -- M02
M -- M03
M -- M04
@enduml
```

## 4. Table Management

```plantuml
@startuml
left to right direction
actor Manager as M
actor Staff as S
rectangle "CSMS - Table Management" {
  usecase "UC-T01\nXem danh sách và trạng thái bàn" as T01
  usecase "UC-T02\nThêm bàn" as T02
  usecase "UC-T03\nCập nhật thông tin bàn" as T03
  usecase "UC-T04\nNgừng sử dụng hoặc mở lại bàn" as T04
}
M -- T01
S -- T01
M -- T02
M -- T03
S -- T03
M -- T04
S -- T04
@enduml
```

## 5. Order Management

```plantuml
@startuml
left to right direction
actor Manager as M
actor Staff as S
rectangle "CSMS - Order Management" {
  usecase "UC-O01\nTạo đơn hàng tại bàn" as O01
  usecase "UC-O02\nChỉnh sửa danh sách món" as O02
  usecase "UC-O03\nXem đơn hàng đang hoạt động" as O03
  usecase "UC-O04\nHủy đơn hàng" as O04
  usecase "UC-O05\nXem chi tiết và lịch sử đơn hàng" as O05
}
S -- O01
S -- O02
M -- O03
S -- O03
S -- O04
M -- O05
S -- O05
@enduml
```

## 6. Billing Management

```plantuml
@startuml
left to right direction
actor Manager as M
actor Staff as S
rectangle "CSMS - Billing Management" {
  usecase "UC-B01\nXem thông tin thanh toán" as B01
  usecase "UC-B02\nThanh toán đơn hàng" as B02
  usecase "UC-B03\nXem lịch sử hóa đơn" as B03
  usecase "UC-B04\nXem doanh thu theo ngày" as B04
}
S -- B01
S -- B02
M -- B03
M -- B04
@enduml
```

## 7. Quan hệ include (sơ đồ bổ sung tùy chọn)

```plantuml
@startuml
left to right direction
actor Staff
rectangle CSMS {
 usecase "UC-O01: Tạo đơn" as Create
 usecase "UC-O04: Hủy đơn" as Cancel
 usecase "UC-B01: Xem thông tin thanh toán" as Preview
 usecase "UC-B02: Thanh toán" as Pay
 usecase "UC-S01: Chiếm dụng bàn" as Reserve
 usecase "UC-S02: Giải phóng bàn" as Release
 usecase "UC-S03: Tính tổng tiền" as Total
 usecase "UC-S04: Tạo hóa đơn" as Invoice
 usecase "UC-S05: Xác nhận đơn đã thanh toán" as Close
}
Staff -- Create
Staff -- Cancel
Staff -- Preview
Staff -- Pay
Create ..> Reserve : <<include>>
Cancel ..> Release : <<include>>
Preview ..> Total : <<include>>
Pay ..> Total : <<include>>
Pay ..> Invoice : <<include>>
Pay ..> Close : <<include>>
Pay ..> Release : <<include>>
@enduml
```

Các hành vi include được thực hiện trong luồng thành công; nhánh lỗi xem đặc tả. Không bắt buộc tách thành use case phụ trong triển khai.

## 8. Quan hệ extend (minh họa tùy chọn)

```plantuml
@startuml
left to right direction
actor Manager
actor Staff
rectangle CSMS {
 usecase "Xem thực đơn" as View
 usecase "Tìm kiếm sản phẩm" as Search
}
Manager -- View
Staff -- View
Search ..> View : <<extend>>
@enduml
```

Chỉ dùng sơ đồ này nếu muốn minh họa việc tách hành vi tìm kiếm khỏi UC-M01. Danh sách chính vẫn gộp hai hành vi. Không include Đăng nhập vào mọi use case; xác thực là precondition. Không dùng generalization giữa Manager và Staff vì quyền không bao hàm nhau.

## 9. Activity Diagram — Thanh toán (UC-B02)

```plantuml
@startuml
start
:Chọn đơn và xem tổng tiền;
if (Đơn OPEN và có món?) then (Có)
 :Chọn phương thức thanh toán;
 :Staff xác nhận đã nhận tiền;
 :Kiểm tra lại trạng thái và nội dung đơn;
 if (Hợp lệ và không thay đổi?) then (Có)
  :Ghi nhận thanh toán và tạo hóa đơn;
  :Cập nhật đơn PAID;
  :Giải phóng bàn AVAILABLE;
  :Hiển thị kết quả;
 else (Không)
  :Thông báo lỗi hoặc yêu cầu kiểm tra lại;
 endif
else (Không)
 :Từ chối thanh toán;
endif
stop
@enduml
```

Đây là luồng giản lược; lỗi liên service và thử lại không tạo trùng hóa đơn được mô tả trong UC-B02.
