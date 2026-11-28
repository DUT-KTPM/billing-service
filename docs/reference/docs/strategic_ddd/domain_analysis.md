# Strategic DDD — Domain Analysis

**Dự án:** Coffee Shop Management System (CSMS)<br>
**Phạm vi:** Một quán cà phê nhỏ, 5 thành viên, 7 ngày.<br>
**Cơ sở:** Requirements Analysis và Use Case Analysis đã thống nhất.

## 1. Domain

Coffee Shop Management — quản lý hoạt động quán cà phê, bao gồm tài khoản nhân viên, thực đơn, bàn, đơn hàng và thanh toán. Hệ thống chỉ có hai vai trò MANAGER và STAFF; không quản lý tiến độ pha chế, kho, đặt bàn trước, bán mang đi hoặc thanh toán trực tuyến.

Strategic DDD xác định các miền nghiệp vụ, ranh giới mô hình và quan hệ giữa chúng trước khi thiết kế kỹ thuật [1–3].

## 2. Subdomains

| Subdomain | Phân loại | Trách nhiệm | Use Case |
|---|---|---|---|
| Order Management | Core | Vòng đời đơn hàng, gọi thêm món, sửa số lượng, hủy và xác nhận thanh toán | UC-O01–O05 |
| Menu Management | Supporting | Sản phẩm, ba danh mục cố định, giá bán và trạng thái bán | UC-M01–M04 |
| Table Management | Supporting | Thông tin bàn, khả năng sử dụng, chiếm dụng và giải phóng bàn | UC-T01–T04 |
| Billing Management | Supporting | Tính tiền, ghi nhận thanh toán, hóa đơn và doanh thu | UC-B01–B04 |
| User Management | Generic | Tài khoản, xác thực, phân quyền và khóa tài khoản | UC-U01–U06 |

Order được chọn làm Core Subdomain vì là trọng tâm nghiệp vụ và học tập của đồ án, không phải vì đã chứng minh được lợi thế cạnh tranh thương mại. Phân loại này là quyết định thiết kế của nhóm, không phải quy tắc chung cho mọi quán cà phê.

## 3. Bounded Contexts

Subdomain thuộc không gian bài toán; Bounded Context thuộc không gian giải pháp, là phạm vi mà một mô hình và ngôn ngữ nghiệp vụ có hiệu lực [2,3].

| ID | Context | Khái niệm chính | Trong phạm vi | Ngoài phạm vi |
|---|---|---|---|---|
| BC-01 | User | User, Role, AccountStatus | Đăng nhập, tài khoản, phân quyền, khóa tài khoản | Đơn hàng, lương, doanh thu |
| BC-02 | Menu | Product, ProductCategory (enum), SellingPrice, ProductStatus | Thực đơn, category cố định DRINK/CAKE/SNACK, giá hiện tại, trạng thái bán | Giá lịch sử đơn hàng, doanh thu |
| BC-03 | Table | Table, TableStatus | Thông tin bàn, chiếm dụng, giải phóng, ngừng/mở lại bàn | Danh sách món, thanh toán |
| BC-04 | Order | Order, OrderItem, OrderStatus, Money | Tạo đơn, chỉnh sửa món, hủy đơn, xác nhận đã thanh toán | Giá thực đơn hiện tại, lập hóa đơn |
| BC-05 | Billing | Invoice, PaymentMethod, Revenue | Tính tiền, xác nhận nhận tiền, lập hóa đơn, doanh thu | Chỉnh sửa món, giá thực đơn, trực tiếp sửa trạng thái bàn |

### Ví dụ về sự khác biệt giữa mô hình

Menu biểu diễn cà phê sữa P001 với giá bán hiện tại 35.000 VND; OrderItem biểu diễn món P001 đã được gọi với đơn giá 30.000 VND và số lượng 3. Khi Menu thay đổi giá, OrderItem cũ giữ nguyên đơn giá, thành tiền 90.000 VND. Không dùng một class Product chung cho mọi context.

### Các quy tắc trọng tâm

- Order có ba trạng thái OPEN, PAID, CANCELLED. Chỉ OPEN được chỉnh sửa hoặc hủy; thanh toán yêu cầu ít nhất một món.
- Một bàn có tối đa một đơn OPEN; khách đến sau gọi thêm món vào đơn hiện tại.
- Table có ba trạng thái AVAILABLE, OCCUPIED, INACTIVE; không ngừng sử dụng bàn OCCUPIED.
- Billing ghi nhận tối đa một hóa đơn thanh toán thành công trên mỗi đơn; hóa đơn đã thanh toán không được sửa hoặc xóa.
- Manager và Staff đều có thể cập nhật thông tin bàn, ngừng sử dụng hoặc mở lại bàn; chỉ Manager thêm bàn.

## 4. Data Ownership

| Context | Dữ liệu sở hữu | Tham chiếu dự kiến |
|---|---|---|
| User | User, Role, AccountStatus | — |
| Menu | Product, ProductCategory (enum), SellingPrice, ProductStatus | — |
| Table | Table, TableStatus | OrderId đang chiếm dụng bàn |
| Order | Order, OrderItem, OrderStatus, tên và đơn giá món đã ghi nhận | TableId, StaffId, ProductId |
| Billing | Invoice, PaymentMethod, số tiền đã thanh toán | OrderId, StaffId |

Mỗi context có thẩm quyền cập nhật dữ liệu do mình sở hữu. Billing yêu cầu Order xác nhận PAID, không trực tiếp sửa dữ liệu Order. Tham chiếu giữa context là ID nghiệp vụ, không phải khóa ngoại vật lý xuyên database. Tên và giá món được sao chép có chủ đích nhằm bảo toàn lịch sử.

## 5. Ánh xạ sang Microservices

| Context | Service dự kiến | Thành viên |
|---|---|---|
| User | User Service | 1 |
| Menu | Menu Service | 2 |
| Table | Table Service | 3 |
| Order | Order Service | 4 |
| Billing | Billing Service | 5 |

Bounded Context không bắt buộc ánh xạ 1:1 với microservice [2]. Nhóm chọn 1:1 vì trách nhiệm rõ ràng, yêu cầu 5 service và thời gian giới hạn. Modular Monolith có thể phù hợp hơn cho quán nhỏ trong thực tế, nhưng Microservices là yêu cầu đồ án.

## 6. Câu hỏi bảo vệ

- **Vì sao DDD?** Để xác định ranh giới mô hình, trách nhiệm và ngôn ngữ từ nghiệp vụ trước khi thiết kế kỹ thuật.
- **Vì sao tách Order và Billing?** Order sở hữu vòng đời đơn, Billing sở hữu thanh toán và hóa đơn; đánh đổi là chi phí giao tiếp và nhất quán dữ liệu.
- **DDD có đồng nghĩa Microservices?** Không; DDD áp dụng được cả với monolith.

## 7. Tài liệu tham khảo

1. Eric Evans (2003), *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley. [DDD Reference](https://www.domainlanguage.com/ddd/reference/).
2. Microsoft Azure Architecture Center, [Use domain analysis to model microservices](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis).
3. Martin Fowler (2014), [Bounded Context](https://martinfowler.com/bliki/BoundedContext.html).

Các nguồn cung cấp nguyên tắc lý thuyết; cách phân chia CSMS là đề xuất áp dụng của nhóm. Mô hình Domain, thiết kế DB và API Contract đã có ở các tài liệu tương ứng; hợp đồng giao tiếp chính thức là docs/api-doc/. Mỗi service thuộc một repository riêng trong DUT-KTPM; không có Category Entity/Repository hoặc use case CRUD danh mục.
