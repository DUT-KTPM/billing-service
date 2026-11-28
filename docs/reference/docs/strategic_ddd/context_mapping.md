# Strategic DDD — Context Mapping

**Dự án:** Coffee Shop Management System (CSMS)

## 1. Mục đích

Context Map mô tả các quan hệ giữa Bounded Context và sự phối hợp giữa các nhóm chịu trách nhiệm cho chúng [1–3]. Với quy mô đồ án, sử dụng bản đồ tương tác nghiệp vụ giản lược và minh họa một quan hệ Customer–Supplier; chưa áp dụng các pattern tích hợp phức tạp.

## 2. Upstream / Downstream và Customer–Supplier

Upstream (U) là phía cung cấp mô hình hoặc hợp đồng mà Downstream (D) phụ thuộc vào. Customer–Supplier là quan hệ phối hợp trong đó nhu cầu của phía sử dụng được xem xét khi phía cung cấp thiết kế và phát triển hợp đồng [1,3]. Không phải cứ gọi API là mặc nhiên có quan hệ Customer–Supplier.

Ví dụ đề xuất: Menu Context (U/Supplier) cung cấp Product ID, Product Name, Selling Price và Product Status cho Order Context (D/Customer). Thành viên phụ trách Menu và Order thống nhất hợp đồng này trước khi triển khai.

## 3. Context Map

Sơ đồ PlantUML dưới đây biểu diễn hướng trao đổi thông tin/yêu cầu nghiệp vụ, **không phải hướng HTTP request**. Chỉ Menu–Order được phân loại U/D và Customer–Supplier; các quan hệ còn lại là tương tác nghiệp vụ, chưa gán pattern Context Mapping chính thức.

```plantuml
@startuml
skinparam componentStyle rectangle
skinparam shadowing false
component "User Context\nGeneric" as User
component "Menu Context\nSupporting" as Menu
component "Order Context\nCore" as Order
component "Table Context\nSupporting" as Table
component "Billing Context\nSupporting" as Billing
User ..> Order : Identity / Role
Menu -right-> Order : Product data\nU/Supplier → D/Customer
Order -right-> Table : Occupy / Release
Table -left-> Order : Table availability
Order -down-> Billing : Order details
Billing -up-> Order : Payment confirmation
Billing -right-> Table : Release after payment
note top of User
  Cung cấp danh tính và quyền hạn
  cho toàn hệ thống; lược bỏ
  các đường liên kết còn lại.
end note
@enduml
```

## 4. Danh sách tương tác

| Context | Nội dung trao đổi | Use Case |
|---|---|---|
| Menu – Order | Thông tin món, giá bán hiện tại, trạng thái bán | UC-O02 |
| Order – Table | Kiểm tra, chiếm dụng và giải phóng bàn | UC-O01, UC-O04 |
| Billing – Order | Lấy chi tiết đơn, xác nhận đã thanh toán | UC-B01, UC-B02 |
| Billing – Table | Yêu cầu giải phóng bàn sau thanh toán | UC-B02 |
| User – Các Context | Danh tính và vai trò người dùng | Các UC được bảo vệ |

## 5. Các luồng tích hợp trọng tâm

### UC-O01 — Tạo đơn tại bàn

Order phối hợp với Table để kiểm tra khả năng sử dụng bàn, tạo đơn OPEN và đưa bàn về OCCUPIED. Hai nhân viên đồng thời tạo đơn trên cùng bàn chỉ được phép có một yêu cầu thành công.

### UC-O02 — Chỉnh sửa danh sách món

Order kiểm tra đơn còn OPEN, lấy thông tin món đang bán từ Menu và lưu tên, đơn giá tại thời điểm thêm món. Khách đến sau gọi thêm vào cùng đơn hiện tại. Không cập nhật ngược giá lịch sử khi Menu đổi giá.

### UC-O04 — Hủy đơn

Order kiểm tra trạng thái OPEN, chuyển CANCELLED và yêu cầu Table giải phóng bàn. Không ghi nhận doanh thu; giữ lịch sử đơn.

### UC-B02 — Thanh toán

Billing lấy thông tin đơn từ Order, kiểm tra đơn OPEN và có món, ghi nhận thanh toán thủ công, tạo hóa đơn duy nhất, yêu cầu Order chuyển PAID và Table giải phóng bàn. Nếu đã tạo hóa đơn nhưng chưa cập nhật được đơn hoặc bàn, retry cùng checkoutId chỉ trả invoice đã lưu; có thể cần đối soát thủ công, không thu tiền lại hoặc tự rollback thanh toán.

Các mô tả trên là kết quả nghiệp vụ mong muốn, không phải sequence diagram hoặc thuật toán giao dịch phân tán đã chốt. Cơ chế cập nhật đồng thời, idempotency cơ bản và compensation an toàn tuân theo Data Consistency; không có tự phục hồi sau crash, partial failure/delayed request có thể cần đối soát thủ công; chi tiết wire contract theo docs/api-doc/.

## 6. Nguyên tắc tích hợp

- Mỗi context sở hữu mô hình và dữ liệu riêng; không sửa trực tiếp dữ liệu của context khác.
- Trao đổi REST đồng bộ theo API Contract và OpenAPI chính thức tại docs/api-doc/ do infrastructure quản lý; các repository service không import mô hình Domain của nhau.
- Duy trì ngôn ngữ thống nhất theo `ubiquitous_language.md`.
- Không cần Shared Kernel, Anti-Corruption Layer, broker hoặc Event Storming đầy đủ cho phạm vi hiện tại.

## 7. Tài liệu tham khảo

1. Eric Evans, [DDD Reference](https://www.domainlanguage.com/ddd/reference/).
2. Microsoft Azure Architecture Center, [Use domain analysis to model microservices](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis).
3. DDD Crew, [Context Mapping](https://github.com/ddd-crew/context-mapping).

Sơ đồ và các tương tác là đề xuất thiết kế của nhóm dựa trên yêu cầu CSMS; nguồn tham khảo cung cấp cơ sở lý thuyết, không mô tả trực tiếp dự án này.
