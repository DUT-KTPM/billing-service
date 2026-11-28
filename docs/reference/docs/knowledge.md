# Tổng Hợp Kiến Thức Môn Kiến Trúc Phần Mềm (Software Architecture)

Hệ thống kiến thức được sắp xếp từ **vi mô (cấp độ viết code)** đến **vĩ mô (cấp độ tổ chức toàn hệ thống)** theo đúng tiến trình giảng dạy trong lớp.

---

## Phần 1: Nền tảng mô hình phân tầng cơ bản

* **MVC (Model – View – Controller)** *(28/08)*: Mẫu kiến trúc kinh điển giúp tách biệt ứng dụng thành 3 thành phần độc lập: dữ liệu/nghiệp vụ (Model), giao diện hiển thị (View) và điều hướng xử lý yêu cầu (Controller).

---

## Phần 2: Design Patterns – Bộ 20/23 mẫu thiết kế GoF (Cấp độ Code / Class)

Giải quyết các bài toán thiết kế cục bộ bên trong mã nguồn.

### 1. Nhóm Khởi tạo (Creational Patterns – 5/5 mẫu)
*Tập trung vào cơ chế tạo đối tượng linh hoạt, che giấu logic khởi tạo phức tạp.*

* **Singleton** *(28/08)*: Đảm bảo một class chỉ có duy nhất một thực thể (instance) và cung cấp điểm truy cập toàn cục.
* **Factory Method** *(28/08)*: Định nghĩa giao diện tạo đối tượng ở lớp cha nhưng để lớp con quyết định lớp nào được khởi tạo.
* **Abstract Factory** *(28/08)*: Tạo ra các "họ" đối tượng liên quan với nhau mà không cần chỉ rõ lớp cụ thể.
* **Builder** *(11/09)*: Tách rời quá trình xây dựng một đối tượng phức tạp khỏi biểu diễn của nó, giúp tạo từng bước.
* **Prototype** *(11/09)*: Tạo đối tượng mới bằng cách sao chép (clone) từ một đối tượng mẫu có sẵn.

### 2. Nhóm Cấu trúc (Structural Patterns – 7/7 mẫu)
*Tập trung vào cách kết hợp các class và object thành những cấu trúc lớn hơn nhưng vẫn linh hoạt.*

* **Adapter** *(11/09)*: Chuyển đổi giao diện của một class thành giao diện khác mà client mong muốn (cầu nối hai hệ thống không tương thích).
* **Bridge** *(18/09)*: Tách rời phần trừu tượng (Abstraction) khỏi phần thực thi (Implementation) để cả hai có thể phát triển độc lập.
* **Composite** *(18/09)*: Tổ chức các đối tượng theo cấu trúc cây để xử lý đồng nhất giữa đối tượng đơn lẻ và nhóm đối tượng.
* **Decorator** *(18/09)*: Gắn thêm trách nhiệm/tính năng mới cho đối tượng một cách linh hoạt lúc chạy (runtime) mà không cần sửa code gốc.
* **Facade** *(25/09)*: Cung cấp một giao diện đơn giản, thống nhất để che giấu sự phức tạp của cả một hệ thống con phía sau.
* **Flyweight** *(25/09)*: Tối ưu bộ nhớ bằng cách chia sẻ tối đa dữ liệu dùng chung giữa số lượng lớn các đối tượng nhỏ.
* **Proxy** *(25/09)*: Cung cấp một đối tượng đại diện để kiểm soát quyền truy cập, cache, hoặc trì hoãn khởi tạo đối tượng thật.

### 3. Nhóm Hành vi (Behavioral Patterns – 8/11 mẫu)
*Tập trung vào sự giao tiếp, phân chia trách nhiệm và luồng xử lý giữa các đối tượng.*

* **Mediator** *(02/10)*: Giảm sự phụ thuộc chằng chịt giữa nhiều đối tượng bằng cách bắt chúng giao tiếp thông qua một đối tượng trung gian.
* **Template Method** *(02/10)*: Định nghĩa bộ khung của một thuật toán ở lớp cha và cho phép lớp con ghi đè các bước cụ thể.
* **Observer** *(16/10)*: Thiết lập cơ chế đăng ký (pub-sub) để tự động thông báo cho nhiều đối tượng khi đối tượng gốc thay đổi trạng thái.
* **State** *(16/10)*: Cho phép đối tượng thay đổi hành vi khi trạng thái nội tại của nó thay đổi.
* **Command** *(16/10)*: Đóng gói một yêu cầu thành một đối tượng độc lập (hỗ trợ lưu log, xếp hàng đợi, undo/redo).
* **Chain of Responsibility**: Chuyển yêu cầu đi dọc theo một chuỗi các bộ xử lý (handlers) cho đến khi có một bộ xử lý nhận và giải quyết nó.
* **Memento** *(23/10)*: Lưu trữ và khôi phục trạng thái trước đó của đối tượng mà không làm lộ chi tiết đóng gói bên trong.
* **Strategy** *(23/10)*: Đóng gói từng thuật toán vào các class riêng biệt và cho phép hoán đổi linh hoạt cho nhau lúc chạy.

> *Ghi chú: Trong 23 mẫu GoF chỉ có 3 mẫu không nằm trong danh sách học là **Interpreter**, **Iterator** và **Visitor**.*

---

## Phần 3: Kiến trúc ứng dụng & Mô hình hóa nghiệp vụ (Cấp độ Module / Service)

Chuyển từ kỹ thuật viết code sang cách tổ chức cấu trúc tổng thể của một ứng dụng hiện đại:

1. **DDD – Domain-Driven Design** *(22/11)*: Phương pháp luận lấy nghiệp vụ cốt lõi (Domain) làm trung tâm để thiết kế phần mềm, phân chia miền nghiệp vụ (Bounded Context) và chuẩn hóa ngôn ngữ chung giữa dev với chuyên gia nghiệp vụ.
2. **Clean Architecture & Hexagonal Architecture** *(29/11)*: Các mẫu kiến trúc giúp cách ly hoàn toàn **Business Logic** khỏi các yếu tố hạ tầng bên ngoài (Database, UI, Framework bên thứ ba) thông qua nguyên tắc đảo ngược phụ thuộc (Dependency Inversion) và cơ chế Ports & Adapters.
3. **CQRS (Command Query Responsibility Segregation)** *(29/11)*: Mẫu kiến trúc tách biệt luồng **Ghi/Cập nhật dữ liệu (Command)** và luồng **Đọc dữ liệu (Query)** thành hai mô hình riêng biệt để tối ưu hiệu năng và khả năng mở rộng.

---

## Phần 4: Kiến trúc hệ thống phân tán (Cấp độ Hạ tầng & Triển khai)

* **Cloud-Native Architecture** *(29/11)*: Phong cách thiết kế hệ thống tận dụng tối đa môi trường đám mây (thường kết hợp Microservices, Containerization, giao tiếp hướng sự kiện và tự động mở rộng quy mô).

---

## Bảng Tóm Tắt Luồng Tư Duy Ôn Tập

| Tầng kiến trúc | Chủ đề đã học | Câu hỏi cốt lõi cần trả lời khi ôn thi |
| :--- | :--- | :--- |
| **1. Code / Class** | 20 GoF Design Patterns | Làm sao để các class khởi tạo, kết nối và giao tiếp linh hoạt, dễ mở rộng? |
| **2. Application** | MVC, Clean, Hexagonal Architecture | Làm sao chia tầng thư mục và bảo vệ logic nghiệp vụ khỏi sự thay đổi của DB/UI? |
| **3. Data & Domain** | DDD, CQRS | Làm sao mô hình hóa nghiệp vụ phức tạp và tối ưu luồng đọc/ghi dữ liệu? |
| **4. System / Infra** | Cloud-Native Architecture | Làm sao chia nhỏ, triển khai và vận hành hệ thống chịu tải cao trên môi trường cloud? |
