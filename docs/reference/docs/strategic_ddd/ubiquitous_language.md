# Strategic DDD — Ubiquitous Language

**Dự án:** Coffee Shop Management System (CSMS)

## 1. Mục đích

Xây dựng ngôn ngữ nghiệp vụ nhất quán giữa các thành viên, tài liệu, mã nguồn, API và test. Trong DDD, ngôn ngữ chung gắn với mô hình trong từng Bounded Context [1,2]. Không bắt buộc một thuật ngữ có cùng mô hình ở mọi context.

## 2. Bảng thuật ngữ

| Thuật ngữ | Tiếng Việt | Ý nghĩa | Context |
|---|---|---|---|
| User | Người dùng | Tài khoản được phép truy cập hệ thống | User |
| Manager | Quản lý | Người có quyền quản lý hoạt động của quán | User |
| Staff | Nhân viên | Người thực hiện nghiệp vụ phục vụ khách | User |
| Role | Vai trò | Xác định quyền hạn | User |
| Product | Sản phẩm | Món được quản lý trong thực đơn | Menu |
| ProductCategory | Danh mục cố định | Enum DRINK (Nước), CAKE (Bánh ngọt), SNACK (Ăn vặt); thuộc tính category của Product, không phải Entity | Menu |
| SellingPrice | Giá bán | Giá hiện tại của sản phẩm | Menu |
| Table | Bàn | Vị trí phục vụ khách tại quán | Table |
| TableStatus | Trạng thái bàn | Khả năng sử dụng hiện tại | Table |
| OccupyTable | Chiếm dụng bàn | Gắn bàn với đơn đang hoạt động | Table |
| ReleaseTable | Giải phóng bàn | Đưa bàn về trạng thái trống | Table |
| Order | Đơn hàng | Tập hợp món khách gọi tại một bàn | Order |
| OrderItem | Món trong đơn | Món đã ghi nhận cùng số lượng và đơn giá | Order |
| UnitPrice | Đơn giá | Giá món tại thời điểm thêm vào đơn | Order |
| OpenOrder | Đơn đang hoạt động | Đơn chưa thanh toán hoặc hủy | Order |
| CancelOrder | Hủy đơn | Kết thúc đơn không ghi nhận thanh toán | Order |
| Invoice | Hóa đơn | Chứng từ nội bộ ghi nhận thanh toán thành công | Billing |
| PaymentMethod | Phương thức thanh toán | Tiền mặt hoặc chuyển khoản | Billing |
| Checkout | Thanh toán | Xác nhận nhận tiền và kết thúc đơn | Billing |
| Revenue | Doanh thu | Tổng giá trị hóa đơn thanh toán thành công | Billing |

## 3. Quy ước trạng thái và giá trị

| Context | Kiểu | Giá trị |
|---|---|---|
| User | Role | MANAGER, STAFF |
| User | AccountStatus | ACTIVE, LOCKED |
| Menu | ProductCategory | DRINK, CAKE, SNACK |
| Menu | ProductStatus | AVAILABLE, UNAVAILABLE |
| Table | TableStatus | AVAILABLE, OCCUPIED, INACTIVE |
| Order | OrderStatus | OPEN, PAID, CANCELLED |
| Billing | PaymentMethod | CASH, BANK_TRANSFER |

AccountStatus và ProductStatus là quy ước tên kỹ thuật đã đề xuất trong Strategic DDD. AVAILABLE của ProductStatus có nghĩa đang bán; AVAILABLE của TableStatus có nghĩa bàn trống.

## 4. Phân biệt thuật ngữ

| Thuật ngữ | Phân biệt |
|---|---|
| Product / OrderItem | Product là sản phẩm trong thực đơn; OrderItem là món đã ghi nhận trong đơn cụ thể. |
| SellingPrice / UnitPrice | SellingPrice có thể thay đổi; UnitPrice bảo toàn giá tại thời điểm gọi món. |
| Order / Invoice | Order còn OPEN có thể chỉnh sửa; Invoice đã thanh toán là bất biến. |
| TableStatus / OrderStatus | Bàn và đơn có vòng đời riêng, mỗi context sở hữu trạng thái của mình. |

Ví dụ: khách gọi ba ly cà phê sữa lúc giá 30.000 VND. Menu đổi giá thành 35.000 VND; các món đã ghi nhận vẫn có UnitPrice 30.000 VND. Món gọi thêm sử dụng giá hiện hành lúc thêm.

## 5. Quy ước sử dụng

- Dùng Product thống nhất trong Menu; không tùy ý đổi thành Drink hoặc MenuItem trong hợp đồng dữ liệu.
- Dùng đúng tên trạng thái đã thống nhất; không đưa lại các trạng thái pha chế DRAFT, PENDING, PREPARING, READY, SERVED.
- Tên thao tác nghiệp vụ như OccupyTable, ReleaseTable, CancelOrder và Checkout phải giữ đúng ý nghĩa khi thiết kế use case, class, API và test.
- Endpoint, kiểu ID và DTO theo API Contract/OpenAPI chính thức tại docs/api-doc/; không dùng ví dụ ở giai đoạn trước để thay hợp đồng.

## 6. Tài liệu tham khảo

1. Eric Evans (2003), *Domain-Driven Design: Tackling Complexity in the Heart of Software*. [DDD Reference](https://www.domainlanguage.com/ddd/reference/).
2. Martin Fowler (2006), [Ubiquitous Language](https://martinfowler.com/bliki/UbiquitousLanguage.html).
