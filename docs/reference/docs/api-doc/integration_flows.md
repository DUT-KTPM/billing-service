# CSMS — Integration flows (REST đồng bộ)

## 1. Tạo đơn — UC-O01

```mermaid
sequenceDiagram
  participant F as Frontend
  participant O as Order
  participant D as neondb (order-service)
  participant T as Table
  F->>O: POST /api/orders {orderId, tableId}
  O->>D: Find by stable orderId
  alt Order đã tồn tại
    O->>O: Verify tableId/staffId
    O-->>F: 200 Order hiện tại hoặc 409 khác dữ liệu
  else Order chưa tồn tại
    O->>T: occupy(tableId, orderId)
    T-->>O: OCCUPIED đúng owner
    O->>D: INSERT OPEN trong local transaction
    O-->>F: 201 Order
  end
```

PK orderId và partial unique OPEN/table bảo vệ dữ liệu cục bộ. Nếu insert chắc chắn thất bại và không còn yêu cầu cạnh tranh chưa rõ kết quả, có thể release đúng owner. Nếu timeout/commit chưa rõ, không tự bù trừ; dùng cùng ID để đọc lại hoặc đối soát thủ công. Retry Order đã PAID/CANCELLED không occupy lại. Không hứa chống mọi request đến trễ.

## 2. Chỉnh sửa món — UC-O02

```mermaid
sequenceDiagram
  participant F as Frontend
  participant O as Order
  participant M as Menu
  participant D as neondb (order-service)
  F->>O: Add/update item + expectedVersion
  O->>D: Read Aggregate
  O->>M: Product hiện tại nếu thêm/tăng số lượng
  M-->>O: Tên, giá, trạng thái bán
  O->>O: Check State / checkout lock / Money
  O->>D: CAS version + items trong local transaction
  O-->>F: 200 Order hoặc lỗi
```

Giảm/xóa không cần lấy giá mới. Tăng lượng khi giá đã đổi trả 409 PRODUCT_PRICE_CHANGED, dùng Add Item để ghi phần tăng theo giá hiện tại. Snapshot cũ giữ nguyên. VERSION_CONFLICT phải đọc lại, không tự retry mutation bằng version mới; không giữ DB transaction qua HTTP.

## 3. Hủy — UC-O04

```mermaid
sequenceDiagram
  participant F as Frontend
  participant O as Order
  participant D as neondb (order-service)
  participant T as Table
  F->>O: POST cancel + expectedVersion
  O->>D: CAS CANCELLED trong local transaction
  O->>T: release(tableId, orderId)
  alt Thành công hoặc không còn owner
    T-->>O: 200 released true/false
    O-->>F: 200 Order
  else Table lỗi
    O-->>F: 503, Order vẫn CANCELLED, cần đối soát
  end
```

Nếu Order đã CANCELLED, retry không tăng version và có thể release lại đúng owner; không cần key riêng, không rollback về OPEN. Một release cũ không được sửa bàn đang thuộc Order khác.

## 4. Thanh toán — UC-B02

```mermaid
sequenceDiagram
  participant F as Frontend
  participant B as Billing
  participant D as neondb (billing-service)
  participant O as Order
  participant T as Table
  F->>B: Preview
  B->>O: Read Order OPEN nonempty
  O-->>B: Snapshot + version
  B-->>F: Preview
  F->>B: Confirm payment + checkoutId + expected total/version
  B->>D: Find invoice by checkout_id
  alt Invoice cùng key đã có
    B->>B: Match orderId/staffId/paymentMethod/expectedTotal
    B-->>F: 200 Invoice hoặc 409 key khác dữ liệu
  else Chưa có invoice
    B->>O: prepare-checkout(checkoutId, expectedVersion)
    O-->>B: Locked snapshot
    B->>B: Verify expectedTotal
    B->>D: INSERT invoice, UNIQUE checkout_id/order_id
    D-->>B: Commit
    B->>O: mark-paid(checkoutId)
    O-->>B: PAID
    B->>T: release(tableId, orderId)
    T-->>B: 200
    B-->>F: 201 Invoice
  end
```

Invoice replay được kiểm tra trước version preview cũ, không mark-paid/release lại. Nếu mark-paid/release lỗi sau invoice commit, trả 503 DEPENDENCY_UNAVAILABLE với details.paymentRecorded=true, invoiceId/orderId/checkoutId, manualReconciliationRequired=true. Không thu tiền lại, không xóa invoice. Replay sau đó chỉ xác nhận invoice đã lưu, không cam kết hoàn tất đồng bộ Order/Table.

Nếu total/version sai trước insert, compensation abort chỉ khi xác định chắc chắn an toàn và không còn insert/commit hoặc request khác chưa rõ kết quả. Nếu process crash, timeout commit hoặc delayed request, dừng việc suy đoán và đối soát thủ công. Không có API xem tiến độ hoặc tự tiếp tục sau restart.

## 5. Doanh thu

Billing truy vấn invoices theo khoảng ngày Việt Nam, tính SUM/COUNT chính xác, kiểm tra giới hạn trước chuyển sang JavaScript number. Thành công trả JSON integer; vượt giới hạn trả 500 REVENUE_OVERFLOW, không trả chuỗi/làm tròn. Invoice đã ghi nhận tiền vẫn tính doanh thu dù Order/Table cần đối soát.

## 6. Kiểm thử khi triển khai

Tạo đơn cùng ID; hai đơn OPEN cùng bàn; CAS conflict; giá thay đổi; empty checkout; invoice unique theo orderId/checkoutId; retry không thu lần hai; release đúng owner; lỗi sau invoice commit trả thông tin đối soát; logout/password/pagination và phân quyền; revenue overflow. Không đặt tiêu chí tự động phục hồi sau crash hoặc chống mọi delayed request. Các sơ đồ chưa phải hệ thống đã chạy.
