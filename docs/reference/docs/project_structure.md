# CSMS — Cấu trúc Polyrepo

Nguồn tài liệu chung chính thức nằm trong repository DUT-KTPM/infrastructure. [Project Structure & Coding Conventions](clean-architecture/project_structure.md) là tài liệu chi tiết duy nhất về cây workspace, vị trí file Clean Architecture và ma trận tài liệu mỗi repo; file này là điểm vào, không duy trì bản template thứ hai.

```text
CSMS-workspace/                       # thư mục chứa các clone, không phải repository thứ 8
├── infrastructure/                   # DUT-KTPM/infrastructure
│   ├── AGENTS.md
│   ├── README.md
│   ├── docs/                         # nguồn tài liệu chung chính thức
│   │   ├── requirements/
│   │   ├── use_cases/
│   │   ├── strategic_ddd/
│   │   ├── microservices-design/
│   │   ├── domain-model-design/
│   │   ├── clean-architecture/
│   │   ├── state-pattern-design/
│   │   ├── db-design/
│   │   └── api-doc/           # Markdown + openapi/*.openapi.yaml
│   ├── gateway/nginx.conf            # dự kiến, chưa tạo
│   ├── compose.yaml                  # dự kiến: 7 containers với Neon
│   ├── compose.offline.yaml          # dự kiến: bật PostgreSQL dự phòng
│   ├── database/offline/init.sql     # dự kiến: chỉ bootstrap DB/role local
│   └── .env.example                  # dự kiến: placeholder, không có secret
├── user-service/                     # DUT-KTPM/user-service
├── menu-service/                     # DUT-KTPM/menu-service
├── table-service/                    # DUT-KTPM/table-service
├── order-service/                    # DUT-KTPM/order-service
├── billing-service/                  # DUT-KTPM/billing-service
└── frontend/                         # DUT-KTPM/frontend
```

Mỗi repository có AGENTS.md riêng khi triển khai và bản tài liệu liên quan đọc được trong workspace; xem [hướng dẫn chung](../AGENTS.md). API Contract/OpenAPI chính thức tại [docs/api-doc/](api-doc/README.md). Hiện đã khởi tạo bộ khung kỹ thuật năm backend; chưa triển khai nghiệp vụ hoặc cấu hình deployment tổng thể.

MVP 7 ngày chỉ có 6 bảng và điều phối REST đồng bộ. Không có lưu tiến độ/tác vụ tự tiếp tục sau crash; các lỗi một phần hoặc request trễ có thể cần đối soát thủ công. Định danh retry là orders.id ổn định và invoices.checkout_id UNIQUE; không thêm repo, package hoặc cơ chế đồng bộ mới.

## Project Initialization — 28/11/2026

Repository GitHub là DUT-KTPM/infrastructure; thư mục clone local là infrastructure. Năm service được khởi tạo bộ khung NestJS riêng, có AGENTS.md và bản sao tài liệu tại docs/reference/; frontend, Gateway và Compose vẫn chưa khởi tạo. Các cây Domain/Use Case/ORM/State trong tài liệu là thiết kế cho bước sau, chưa phải code đã tồn tại.

Mỗi Neon Project riêng sử dụng database mặc định neondb. DATABASE_URL dùng cho runtime; DIRECT_DATABASE_URL dùng endpoint direct cho migration tương lai trên cùng project. Không chứa secret trong ví dụ/Git. PostgreSQL offline vẫn cần database/role riêng theo service; tên database local có thể phân biệt vì chung server, không làm thay đổi quy ước neondb trên Neon.

Health scaffold chạy với DATABASE_ENABLED=false, không cần DB. GET /health chỉ kiểm tra tiến trình HTTP; kiểm tra DB readiness trong mục triển khai đầy đủ là công việc sau. Chưa có schema/migration ứng dụng, nghiệp vụ, Gateway hoặc Compose được triển khai trong bước này.
