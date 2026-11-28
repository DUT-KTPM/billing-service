# CSMS — Data Consistency (MVP 7 ngày)

## 1. Phạm vi

Mục tiêu là minh họa Microservices, DDD, Clean Architecture và State Pattern. Giữ local transaction, Optimistic Locking, checkout lock, ràng buộc duy nhất, atomic update và idempotency cơ bản. Billing điều phối trực tiếp bằng synchronous REST. Không có transaction SQL xuyên database, không cam kết exactly-once hoặc nhất quán tuyệt đối khi partial failure, process crash, delayed request.

Không có cơ chế tự động phục hồi sau crash, tác vụ chạy nền hoặc lưu tiến độ thực hiện. Lỗi không xác định có thể cần đối soát thủ công từ dữ liệu hiện có; không thêm bảng hoặc API phục hồi. Business Rules vẫn là điều kiện của luồng thành công; giới hạn lỗi liên service được công bố ở NFR-R04.

## 2. Tạo đơn — UC-O01

1. Client sinh UUID `orderId` một lần và giữ nguyên khi gửi lại `POST /api/orders` với `{orderId, tableId}`. `staffId` lấy từ JWT.
2. Order kiểm tra ID trước khi gọi Table. Nếu đơn đã tồn tại, so khớp tableId/staffId; cùng yêu cầu trả `200` với Order hiện tại, kể cả PAID/CANCELLED, không tạo hoặc chiếm bàn lại. Khác dữ liệu trả `409 IDEMPOTENCY_KEY_REUSED`, không lộ dữ liệu của actor khác.
3. Nếu chưa tồn tại, gọi Table occupy với cùng orderId. Table dùng atomic conditional update từ AVAILABLE sang OCCUPIED; retry cùng owner trả thành công.
4. Lưu Order OPEN bằng local transaction. PK orders.id và partial unique index trên orders(table_id) WHERE status='OPEN' bảo vệ không tạo trùng. Thành công lần đầu trả `201`. Nếu insert đụng PK, đọc lại để xử lý replay; không ghi đè đơn cũ.
5. Chỉ release để compensation khi chắc chắn insert đã rollback, không có Order hợp lệ và không có yêu cầu đang bay/đồng thời có thể ghi thành công. Không suy diễn từ timeout rằng DB chưa commit. Nếu không đủ chắc chắn, giữ dữ liệu và đối soát thủ công.

Chỉ gửi lại tuần tự cùng orderId, không tự sinh ID mới khi mất phản hồi. Không bảo đảm chống mọi race của request trễ hoặc hai request cùng ID nhưng payload khác nhau trước khi Order được lưu; đây là giới hạn MVP, không bổ sung bảng theo dõi thao tác.

## 3. Chỉnh sửa và hủy đơn

- Chỉ OPEN và không bị checkout lock được chỉnh sửa/hủy. Order dùng expectedVersion và compare-and-swap; cập nhật Order cùng OrderItems trong local transaction, rollback toàn bộ nếu version không khớp. Retry no-op không tăng version.
- Thêm sản phẩm phải kiểm tra Menu và lưu snapshot tên/giá. Tăng số lượng khi giá đổi trả PRODUCT_PRICE_CHANGED, yêu cầu dùng Add Item với giá mới; giảm số lượng giữ đơn giá cũ. Không giữ DB transaction trong lúc gọi HTTP.
- Hủy: lưu CANCELLED bằng local transaction, sau đó gọi release(tableId, orderId) trực tiếp. Nếu đã CANCELLED, retry trả đơn hiện tại và có thể gọi lại release đúng owner; không chuyển về OPEN, không ghi doanh thu. Không dùng Idempotency-Key riêng cho hủy.
- Nếu Table lỗi sau khi hủy, trả lỗi DEPENDENCY_UNAVAILABLE với details.orderId và manualReconciliationRequired=true; dữ liệu Order vẫn CANCELLED. Không có phản hồi accepted/chờ xử lý hoặc tự tiếp tục sau restart.

## 4. Thanh toán — UC-B02

Staff xác nhận CASH/BANK_TRANSFER thủ công. Client giữ một `Idempotency-Key` UUID làm `checkoutId` cho lần xác nhận đó. Billing thực hiện trực tiếp:

```mermaid
sequenceDiagram
    participant F as Frontend
    participant B as Billing
    participant O as Order
    participant D as neondb (billing-service)
    participant T as Table
    F->>B: POST checkout + checkoutId + expected version/total
    B->>D: Find invoice by checkout_id
    alt Invoice đã tồn tại và dữ liệu khớp
      D-->>B: Invoice
      B-->>F: 200 Invoice đã ghi nhận
    else Chưa có invoice
      B->>O: prepare-checkout(checkoutId, expectedVersion)
      O-->>B: Snapshot đã khóa
      B->>B: Verify expectedTotal / paymentMethod
      B->>D: INSERT invoice trong local transaction
      D-->>B: Invoice committed
      B->>O: mark-paid(checkoutId)
      O-->>B: PAID
      B->>T: release(tableId, orderId)
      T-->>B: released hoặc không còn owner
      B-->>F: 201 Invoice
    end
```

Order khóa bằng orders.checkout_id, kiểm tra OPEN/nonempty/expectedVersion. Cùng checkoutId đang giữ khóa trả snapshot trước khi so phiên bản preview cũ; checkout khác trả CHECKOUT_IN_PROGRESS. Khóa được lưu bằng optimistic update, không giữ DB transaction qua HTTP. PAID giữ checkout_id để mark-paid cùng ID là no-op; không thêm trạng thái nghiệp vụ thứ tư.

Invoice lưu `checkout_id NOT NULL UNIQUE` và `order_id UNIQUE`. Nhánh replay so khớp checkoutId, orderId, staffId, paymentMethod và expectedTotal với invoice đã lưu; khác dữ liệu trả IDEMPOTENCY_KEY_REUSED. Không yêu cầu expectedOrderVersion của preview cũ còn khớp và không lưu nó như một payload phục hồi. Nếu order đã có invoice bởi checkoutId khác, trả ORDER_ALREADY_PAID, không tạo invoice mới. Khi UNIQUE conflict, đọc lại dữ liệu đã commit để phân loại replay/conflict.

Replay chỉ trả invoice, không tự chạy mark-paid/release còn thiếu. `200 Invoice` có nghĩa là đã ghi nhận thanh toán, không chứng minh Table/Order đã đồng bộ sau một lần lỗi trước đó. Nhân viên đối soát nếu biết lần trước có partial failure.

## 5. Lỗi một phần và compensation

| Điểm lỗi | Hành vi MVP |
|---|---|
| Không khóa được Order | Không tạo invoice; trả lỗi phù hợp |
| Tổng/version sai trước insert invoice | Có thể abort đúng checkoutId nếu biết chắc an toàn; nếu có timeout/yêu cầu khác chưa rõ kết quả, giữ khóa và đối soát |
| Timeout khi insert/commit invoice | Không abort hoặc kết luận chưa thanh toán; tra lại bằng cùng checkoutId hoặc đối soát thủ công |
| Invoice đã commit, Order hoặc Table lỗi | Giữ invoice; không thu tiền lần nữa, không xóa invoice hoặc tự rollback thanh toán. Trả 503 DEPENDENCY_UNAVAILABLE với details.paymentRecorded=true, invoiceId, orderId, checkoutId, manualReconciliationRequired=true |
| Process crash giữa các bước | Không tự tiếp tục sau restart; dữ liệu có thể cần đối soát thủ công |
| Request occupy/prepare/abort đến trễ | Có thể gây trạng thái không đồng bộ; không cam kết chống mọi delayed request |

Compensation chỉ thực hiện trực tiếp trong một luồng đang chạy khi đã biết chắc chưa ghi invoice, không còn insert/commit hoặc yêu cầu cạnh tranh chưa rõ kết quả. Không tự mở khóa theo timeout hoặc TTL. Abort chỉ mở khóa đúng checkoutId; không lưu dấu vết chống request prepare cũ sau abort. Atomic release chỉ cập nhật đúng current_order_id nên một release cũ không được giải phóng bàn của Order mới.

## 6. Kiểm thử phù hợp phạm vi

- Domain: trạng thái đơn, checkout lock, nonempty, quantity, snapshot giá và invoice bất biến.
- Persistence: PK orderId, partial unique OPEN/table, UNIQUE order_id/checkout_id trên invoice, CAS version và atomic occupy/release.
- API: retry tạo đơn cùng ID, retry thanh toán trả invoice, key khác payload bị từ chối; hủy lặp không tăng version; lỗi sau invoice commit không thu tiền lần nữa.
- Giả lập partial failure để kiểm tra lỗi/thông tin đối soát; không đặt tiêu chí tự động phục hồi sau process crash.

Thiết kế chưa được triển khai/kiểm thử runtime. Hợp đồng cụ thể tại [API docs](../api-doc/README.md), schema tại [Database Design](../db-design/database_schema.md).
