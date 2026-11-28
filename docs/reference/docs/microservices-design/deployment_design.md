# CSMS — Deployment Design

## 1. Phương án triển khai

Docker Compose quản lý ứng dụng local/demo trên một máy, mặc định **7 containers**: Frontend, Nginx và 5 microservice. Database sử dụng **5 Neon Cloud PostgreSQL Projects độc lập**, nằm ngoài Compose. Mỗi microservice có Dockerfile riêng, build/deploy độc lập. Không yêu cầu Kubernetes, service registry, máy chủ ứng dụng cloud hoặc autoscaling. Chế độ mặc định cần Internet để kết nối Neon.

```mermaid
flowchart TD
    C[Browser] -->|localhost:8080| G
    subgraph HOST[Host / Docker Engine / Compose - 7 containers]
      G[Nginx Gateway]
      F[Frontend container]
      G --> F
      subgraph NET[csms-network]
        U[User :3001]
        M[Menu :3002]
        T[Table :3003]
        O[Order :3004]
        B[Billing :3005]
      end
      G --> U
      G --> M
      G --> T
      G --> O
      G --> B
    end
    subgraph NEON[Neon Cloud PostgreSQL - ngoài Docker Compose]
      UD[(Project User: neondb / user-service)]
      MD[(Project Menu: neondb / menu-service)]
      TD[(Project Table: neondb / table-service)]
      OD[(Project Order: neondb / order-service)]
      BD[(Project Billing: neondb / billing-service)]
    end
    U -->|DATABASE_URL / TLS| UD
    M -->|DATABASE_URL / TLS| MD
    T -->|DATABASE_URL / TLS| TD
    O -->|DATABASE_URL / TLS| OD
    B -->|DATABASE_URL / TLS| BD
```

Gateway phục vụ điểm vào duy nhất cho giao diện và API. Các service gọi trực tiếp qua DNS tên service trong Compose; không công khai port backend theo mặc định. Không có PostgreSQL container, DB port mapping hoặc postgres-data volume trong cấu hình mặc định; kết nối Neon là kết nối ra ngoài qua TLS. Luồng REST nội bộ xem interservice_communication.md.

## 2. Cấu hình dự kiến

| Thành phần | Cấu hình |
|---|---|
| Public port | 8080 |
| Internal network | csms-network |
| Backend ports | 3001–3005 |
| PostgreSQL | 5 Neon Projects độc lập: neondb (user-service), neondb (menu-service), neondb (table-service), neondb (order-service), neondb (billing-service) |
| Persistent storage | Neon quản lý dữ liệu; Compose mặc định không tạo DB volume |
| Environment | DATABASE_URL riêng từng service; .env không commit, .env.example chỉ chứa placeholder |
| Transport | TLS bắt buộc cho mọi kết nối Neon |
| Schema management | TypeORM Migration theo service; synchronize: false |
| Health checks | Backend readiness kiểm tra kết nối database sở hữu; không có container Neon để health check |
| Restart policy | Khi phù hợp cho môi trường demo |

Compose cung cấp DNS theo tên service và có thể chờ dependency trong Compose đạt health check [1–2]. Neon là dịch vụ bên ngoài, không khai báo như PostgreSQL container trong depends_on. Health check khi khởi động không thay thế xử lý lỗi runtime; backend cần timeout, retry có giới hạn và báo lỗi phù hợp khi mất kết nối database.

### 2.1. Kết nối và bảo mật

- Tạo riêng Project User, Menu, Table, Order, Billing với database tương ứng. Tên project là minh họa; không dùng một project chung chứa năm database.
- Mỗi container backend nhận biến `DATABASE_URL` của đúng project/database sở hữu và thông tin xác thực riêng. Nếu dùng `.env` chung ở host, đặt các khóa `USER_DATABASE_URL`, `MENU_DATABASE_URL`, `TABLE_DATABASE_URL`, `ORDER_DATABASE_URL`, `BILLING_DATABASE_URL`, rồi ánh xạ từng khóa thành `DATABASE_URL` trong đúng service. Không cấp cả năm URL cho mọi container hoặc cấp URL cho Frontend/Nginx.
- Lấy Connection String từ Neon, giữ yêu cầu TLS, chẳng hạn `sslmode=require` hoặc chế độ nghiêm ngặt hơn theo driver [4]. Không vô hiệu hóa TLS khi kết nối Neon.
- Không commit Connection String thật, `.env`, mật khẩu hoặc thông tin xác thực lên Git; không in URL trong log/lỗi. Tài liệu và `.env.example` chỉ dùng placeholder như `USER_DATABASE_URL=<NEON_USER_DATABASE_URL>`. Cấu hình thật được cấp riêng khi chạy và phải được loại khỏi Git khi triển khai mã nguồn.
- Mỗi tài khoản ứng dụng chỉ được truy cập database sở hữu; không dùng chung tài khoản đặc quyền, không SQL/FK/join/ORM trực tiếp xuyên service.

### 2.2. Migration theo service

Mỗi service sở hữu TypeORM Migration và cấu hình DataSource riêng, đọc `DIRECT_DATABASE_URL` (endpoint direct cùng Neon Project/neondb) của chính service. Luôn đặt `synchronize: false`; không bật `synchronize: true`, kể cả khi phát triển/offline [5]. Không dùng script init chung để quản lý schema của cả năm service.

Trình tự dự kiến: chuẩn bị project/database và quyền riêng → cấp secret, kiểm tra TLS → chạy migration đã được duyệt trên từng database → khởi chạy backend với schema tương thích. Chỉ một tiến trình được giao chạy migration cho mỗi database tại một thời điểm; xử lý migration lỗi trước khi service sẵn sàng. Lệnh cụ thể được xác định khi có package scripts/DataSource thực tế. Tài liệu này không tạo migration hoặc thiết kế schema.

### 2.3. PostgreSQL Docker dự phòng offline

Chỉ bật tường minh khi phát triển hoặc demo offline bằng cấu hình bổ sung dự kiến `compose.offline.yaml`; không đưa PostgreSQL vào stack mặc định. Dự phòng có thể dùng một PostgreSQL container chứa năm database và role riêng, thêm named volume để giữ dữ liệu. Khi đó tổng cộng là **8 containers, chỉ cho chế độ dự phòng**.

Chuyển `DATABASE_URL` của cả năm service sang đúng database local và chạy cùng TypeORM Migrations, vẫn `synchronize: false`, không dùng chung superuser. Script init nếu cần chỉ tạo database/role cho dự phòng; schema do migration của từng service quản lý. Không công khai DB port theo mặc định. Dữ liệu offline và Neon là hai bộ dữ liệu riêng; chuyển URL không sao chép hoặc đồng bộ dữ liệu tự động. Không tự động chuyển database khi Neon lỗi trong luồng nghiệp vụ đang chạy.

Với image PostgreSQL chính thức, script init chỉ áp dụng khi data directory mới; cập nhật schema sau đó dùng migration [6]. Không xóa volume khi chỉ muốn restart. Chính sách TLS cho PostgreSQL local được cấu hình riêng; mọi kết nối Neon vẫn bắt buộc TLS.

## 3. Technology Stack

| Thành phần | Công nghệ |
|---|---|
| Frontend | React + TypeScript |
| Backend | NestJS + TypeScript |
| Database | Neon Cloud PostgreSQL — 5 Projects độc lập; Docker PostgreSQL chỉ dự phòng |
| ORM | TypeORM, quản lý schema bằng Migration |
| Gateway | Nginx |
| Authentication | JWT + bcrypt |
| API documentation | Swagger / OpenAPI |
| Unit test | Jest |
| Deployment | Docker Compose mặc định 7 containers |
| Version control | GitHub |
| Coding agent | Codex |

Neon PostgreSQL, TypeORM Migration, DATABASE_URL riêng qua TLS và Compose mặc định 7 containers là quyết định kiến trúc đã thống nhất. Các công nghệ ứng dụng khác vẫn là đề xuất; thay đổi framework cần được nhóm thống nhất, giữ DDD, Clean Architecture, State Pattern và Microservices. Không bổ sung broker hoặc framework khác chỉ để tăng số lượng công nghệ.

## 4. Polyrepo — DUT-KTPM

Đúng 7 repositories clone ngang hàng trong CSMS-workspace. infrastructure quản lý tài liệu chung, API Contract/OpenAPI tại docs/api-doc/, Nginx Gateway và Docker Compose. Mỗi service/frontend tự quản lý source, package/lockfile, tests và Dockerfile riêng; không import source xuyên repo.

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

Đây là cấu trúc cuối cùng dự kiến; lần cập nhật này chỉ tổ chức tài liệu trong infrastructure, chưa tạo các cấu hình/source trong cây. Chạy Compose từ infrastructure; build contexts dự kiến là `../user-service`, `../menu-service`, `../table-service`, `../order-service`, `../billing-service` và `../frontend`. Không dùng đường dẫn ./services/... của Monorepo. Gateway thuộc infrastructure; migration thuộc Infrastructure Layer trong repository sở hữu database.

Mỗi repository sau này có root AGENTS.md riêng và tài liệu liên quan đọc được từ sibling infrastructure/docs hoặc snapshot có commit nguồn nếu workspace không đọc được sibling. Xem [Project Structure](../clean-architecture/project_structure.md) về phạm vi hướng dẫn và ma trận tài liệu. Các nhóm cập nhật contract tại infrastructure trước khi triển khai thay đổi giao tiếp đã thống nhất.

## 5. Phân công

| Thành viên | Service | Trách nhiệm bổ sung đề xuất |
|---|---|---|
| 1 | User | Xác thực, phối hợp cấu hình bảo mật |
| 2 | Menu | Hỗ trợ Gateway / Compose |
| 3 | Table | Kiểm thử chiếm dụng và release đồng thời |
| 4 | Order | Domain Model, State Pattern |
| 5 | Billing | Checkout, retry và nhất quán dữ liệu |

Frontend và tích hợp chung cần phân chia theo chức năng; phân công bổ sung chưa phải quyết định cố định.

## 6. Lệnh vận hành dự kiến

Chạy từ CSMS-workspace/infrastructure sau khi clone đủ các repo ngang hàng và tạo Compose, Dockerfile, cấu hình thực tế: cấp đủ năm URL và chạy migration từng service theo mục 2.2 trước khi dùng ứng dụng.

```bash
# Build và chạy 7 containers ứng dụng với Neon
docker compose up --build -d
# Kiểm tra trạng thái
docker compose ps
# Xem log Order Service (không ghi Connection String)
docker compose logs -f order-service
# Dừng ứng dụng; không xóa dữ liệu Neon
docker compose down
```

Khi chọn dự phòng offline, cấp URL local riêng và dùng cả hai file cấu hình cho các lệnh up/ps/logs/down. Ví dụ dự kiến, chỉ chạy khi file bổ sung đã được tạo:

```bash
docker compose -f compose.yaml -f compose.offline.yaml up --build -d
docker compose -f compose.yaml -f compose.offline.yaml down
```

Không dùng `down -v` nếu muốn giữ dữ liệu dự phòng. Migration offline cũng phải hoàn tất trước khi backend sẵn sàng. Các lệnh trên chưa được chạy trong lần cập nhật tài liệu này.

## 7. Tiêu chí nghiệm thu triển khai

- Compose mặc định đúng 7 containers, không có PostgreSQL local; năm backend build/chạy riêng, gọi nội bộ bằng tên service.
- Frontend truy cập qua Gateway, API nội bộ không công khai.
- Mỗi service kết nối đúng một trong năm Neon Projects/database bằng DATABASE_URL riêng qua TLS; không truy cập database khác.
- TypeORM Migrations chạy đúng database, synchronize: false; dữ liệu Neon còn sau restart/recreate containers ứng dụng.
- Health check/log hỗ trợ chẩn đoán mà không lộ secret; Connection String và thông tin xác thực không nằm trong Git.
- Cấu hình offline chỉ được bật tường minh, giữ quyền riêng, migrations và dữ liệu qua named volume.
- Chạy được luồng tạo đơn, gọi thêm món, thanh toán, giải phóng bàn và các kiểm thử lỗi trong data_consistency.md; không thay đổi cơ chế nhất quán đã thống nhất.

MVP chỉ 6 bảng, không có tiến độ thực thi hoặc tác vụ nền tự phục hồi. Restart policy cho container không đồng nghĩa tiếp tục thanh toán bị gián đoạn; dữ liệu có thể cần đối soát thủ công sau partial failure/process crash/delayed request.

Đây là tài liệu thiết kế, chưa tạo Dockerfile/Compose, Neon Projects hoặc kiểm thử kết nối thực tế. Host ứng dụng vẫn là điểm lỗi chung; Internet/Neon là phụ thuộc bên ngoài. Năm project không tự bảo đảm hệ thống chịu lỗi hay có transaction phân tán.

## 8. Tham khảo

1. Docker, [Networking in Compose](https://docs.docker.com/compose/how-tos/networking/).
2. Docker, [Control startup and shutdown order in Compose](https://docs.docker.com/compose/how-tos/startup-order/).
3. Docker, [Docker Compose overview](https://docs.docker.com/compose/).
4. Neon, [Connect from any application](https://github.com/neondatabase/website/blob/main/content/docs/connect/connect-from-any-app.md).
5. TypeORM, [Migration setup](https://typeorm.io/docs/migrations/setup/).
6. Docker Official Image, [Postgres initialization scripts](https://hub.docker.com/_/postgres).

## Project Initialization — 28/11/2026

Repository GitHub là DUT-KTPM/infrastructure; thư mục clone local là infrastructure. Năm service được khởi tạo bộ khung NestJS riêng, có AGENTS.md và bản sao tài liệu tại docs/reference/; frontend, Gateway và Compose vẫn chưa khởi tạo. Các cây Domain/Use Case/ORM/State trong tài liệu là thiết kế cho bước sau, chưa phải code đã tồn tại.

Mỗi Neon Project riêng sử dụng database mặc định neondb. DATABASE_URL dùng cho runtime; DIRECT_DATABASE_URL dùng endpoint direct cho migration tương lai trên cùng project. Không chứa secret trong ví dụ/Git. PostgreSQL offline vẫn cần database/role riêng theo service; tên database local có thể phân biệt vì chung server, không làm thay đổi quy ước neondb trên Neon.

Health scaffold chạy với DATABASE_ENABLED=false, không cần DB. GET /health chỉ kiểm tra tiến trình HTTP; kiểm tra DB readiness trong mục triển khai đầy đủ là công việc sau. Chưa có schema/migration ứng dụng, nghiệp vụ, Gateway hoặc Compose được triển khai trong bước này.
