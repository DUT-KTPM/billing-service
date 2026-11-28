# AGENTS.md — CSMS repository instructions

## 1. Mission and scope

Coffee Shop Management System (CSMS): single small café, academic Software Architecture project, team of five, seven-day implementation target. Prefer simple, maintainable, testable solutions. Exactly five business microservices: User, Menu, Table, Order, Billing. Apply Strategic DDD, basic Tactical DDD, Clean Architecture, State Pattern for Order, and Docker Compose. Do not add unrelated patterns or features merely to demonstrate them.

This is the common instruction file for DUT-KTPM/infrastructure, stored at its repository root as AGENTS.md. Follow any more specific approved instructions for the relevant service. Do not assume design documents or code not yet created exist.

## 2. Read the design before editing

Read relevant documents, not just this summary:

- `docs/knowledge.md` (course context).
- `docs/requirements/tongquan.md`, `functional_requirements.md`, `business_rules.md`, `non_functional_requirements.md`.
- `docs/use_cases/use_case_list.md`, `use_case_diagrams.md`, `use_case_specifications.md`.
- `docs/strategic_ddd/domain_analysis.md`, `ubiquitous_language.md`, `context_mapping.md`.
- `docs/microservices-design/microservices_architecture.md`, `interservice_communication.md`, `data_consistency.md`, `deployment_design.md`.
- `docs/domain-model-design/domain_models.md`, `class_diagrams.md`.
- `docs/clean-architecture/clean_architecture_design.md`, `project_structure.md`.

Also read docs/state-pattern-design/, docs/db-design/ and the official API Contract and five OpenAPI Specifications at docs/api-doc/. Requirements and business rules define behavior. OpenAPI defines the official wire contract; other illustrative code/diagrams must not override it. Consult docs/api-doc/README.md for final MVP decisions and contract change coordination. If documents conflict, identify the conflict and ask for a decision instead of silently changing the requirements. Do not introduce new scope or finalize unresolved architectural decisions without approval.

## 3. Architecture rules (mandatory)

- Use Polyrepo under GitHub Organization DUT-KTPM: infrastructure, user-service, menu-service, table-service, order-service, billing-service, frontend. Clone all seven as siblings in CSMS-workspace; it is not an eighth repository. Each service remains independently buildable/deployable. infrastructure owns shared documentation, OpenAPI Contract, Nginx Gateway and Docker Compose; do not put application source in infrastructure/services.
- Use five independent Neon Cloud PostgreSQL Projects, one per service. Each project uses the default database `neondb`; each service accesses only its own project/database. Separate DB credentials and privileges. No cross-service SQL, FK, direct ORM relation or join. Do not import another service's domain/source code.
- Interservice communication: synchronous REST over internal network; Order calls Menu/Table; Billing calls Order/Table. User supplies identity/account authorization. Avoid new circular dependencies.
- Gateway routes public requests; no business logic in Nginx. Do not expose internal endpoints or DB/backend ports publicly by default. Internal APIs require service authentication; private networking alone is insufficient.
- Default Docker Compose runs seven containers: frontend, Nginx and five backend services. Neon is external. PostgreSQL Docker is an explicit development/offline-demo fallback only; preserve five databases and separate roles (distinct local names when sharing one offline PostgreSQL server). Run Compose from infrastructure with sibling build contexts ../user-service, ../menu-service, ../table-service, ../order-service, ../billing-service, ../frontend.
- Each backend receives its own DATABASE_URL for its project/database, uses TLS for Neon and service-owned TypeORM Migrations. Set synchronize: false; never enable synchronize: true, including offline. Do not share connection strings or give DB secrets to frontend/Nginx. Never commit Connection Strings, actual DATABASE_URL values or credentials; examples use placeholders only, logs must not expose secrets.
- Application stack remains React/TypeScript, NestJS/TypeScript, TypeORM, PostgreSQL, Jest. Do not switch frameworks or introduce a broker/Kubernetes without approval.
- Product category is a fixed Domain enum ProductCategory: DRINK, CAKE, SNACK. No Category Entity/Repository/Controller, categories table or category CRUD use case. FR-M06 and UC-M05 are retired; keep the other IDs. Product means sản phẩm, including drinks, cakes and snacks.

## 4. Clean Architecture rules (mandatory)

Use `src/domain`, `src/application`, `src/infrastructure`, `src/presentation`; create only needed subdirectories.

| Layer | Responsibility | Allowed project dependencies |
|---|---|---|
| Domain | Entities, value objects, aggregates, states, enums, repository interfaces, domain errors | Domain only |
| Application | Use cases, input/output DTOs, gateway interfaces, coordination | Application, Domain |
| Infrastructure | ORM entities, mappers, repository implementations, HTTP gateways, external service DTOs, migrations, configuration | Infrastructure, Application, Domain |
| Presentation | Controllers, request/response DTOs, internal API DTOs, guards, decorators, exception filters | Presentation, Application; Domain types only when useful |
| Composition Root | Wiring, dependency injection, bootstrap | All required layers |

- No Domain BaseEntity. BaseOrmEntity/AuditableOrmEntity are optional Infrastructure-only mapping helpers in src/infrastructure/persistence/entities/, local to each service; no shared base across services, no TypeORM Active Record base.
- Domain directories: entities, value-objects, states, enums, repositories (interfaces), errors. Application: use-cases, dto (input/output), ports (gateway interfaces). Infrastructure: persistence/entities, persistence/mappers, persistence/repositories, persistence/migrations, gateways, external-dtos. Presentation: controllers, dto/requests, dto/responses, dto/internal, guards, decorators, filters.
- Internal API DTOs for endpoints this service provides belong to Presentation. Wire DTOs for services it calls belong to Infrastructure/external-dtos; gateways map them into Application outputs. Do not share NestJS DTO classes across repositories or import wire DTOs into Domain/Application.
- Domain and Application remain free of NestJS/TypeORM/Axios and HTTP-specific types. No SQL or concrete HTTP client in use cases.
- Define repository interfaces in Domain, external service ports in Application; implement them in Infrastructure. Inject adapters via constructor and configure providers/tokens/factories at composition root (`app.module.ts`, `main.ts`). TypeScript interfaces need runtime DI tokens when using NestJS.
- Separate Domain Entity and ORM Entity, map explicitly. Rehydrate existing identity, price snapshot, version, state and checkout lock correctly; do not replay creation behavior during loading.
- Controllers validate/translate HTTP and invoke use cases; do not implement core business rules or directly call DB adapters. Map application/domain errors to HTTP at boundary. Never return ORM entities, passwordHash or secrets.
- OrderItem changes go through Order Aggregate Root, never an independent OrderItemRepository. Keep Money local to each context. Use InvoiceItemSnapshot for immutable invoice lines. Checkout is a synchronous Application Use Case; no separate execution-state model or storage.
- Use State Pattern only for Order (OpenState, PaidState, CancelledState). Follow docs/state-pattern-design/ for method signatures and implementation guidance. Table uses enum and guarded transitions; no extra pattern needed.

## 5. Business invariants (do not break)

- Roles: MANAGER and STAFF only. Manager does not automatically inherit Staff permissions. Check exact actor rights in FR/UC. Locked accounts cannot use protected functions; validate current account status/role as required, not only token expiry. Passwords are hashed; no plaintext storage.
- Manager manages users and menu; both roles view menu/tables/orders; Manager alone adds tables; both can edit/deactivate/reactivate tables. Staff alone creates/edits/cancels orders and confirms payment. Manager views invoices/revenue.
- Table: AVAILABLE, OCCUPIED, INACTIVE. Only AVAILABLE can be occupied or deactivated; INACTIVE can be activated; release must match currentOrderId. At most one OPEN order per table. Do not allow arbitrary status assignment.
- Order: OPEN, PAID, CANCELLED only. OPEN can be edited/cancelled unless locked for checkout. PAID/CANCELLED are read-only terminal states. Checkout requires nonempty OPEN order. No kitchen/service status. Guests ordering additional products use existing OPEN order.
- Menu: positive integer VND price; only available products can be added. Preserve product name and unit price when added. Do not reprice historical lines. Same product at different prices must remain separate lines. Quantity is positive integer. When merging same product and price, do not overwrite existing historical snapshots.
- Billing: CASH or BANK_TRANSFER, manually confirmed by Staff. One successful invoice per order, immutable invoice and line snapshots; revenue from successful invoices only. Total equals sum of recorded unit price times quantity. No external payment gateway.
- Out of scope: reservations, merging/moving tables, takeaway, inventory, promotions, toppings/sizes, multibranch, real-time requirements, public customer accounts.

## 6. Consistency, security and MVP limits

This is a seven-day Software Architecture course project focused on Design Patterns, DDD, Clean Architecture and Microservices. Follow docs/microservices-design/data_consistency.md and the official OpenAPI in docs/api-doc/.

- Database Design has exactly six tables: users, products, tables, orders, order_items, invoices. No execution/progress tables or payload ledger. Invoice checkout_id is NOT NULL UNIQUE; order_id is UNIQUE. Order checkout_id is the nullable checkout lock and remains after PAID.
- Keep Local Transaction, Optimistic Locking/CAS, Checkout Lock, partial unique OPEN Order per table, atomic occupy/release with matching owner, and basic idempotency. No DB transaction remains open across HTTP calls.
- Create Order uses client-supplied stable orderId in the body, stored as orders.id. Look up before occupy; same tableId/staffId returns the existing Order even if terminal, mismatched identity/payload returns conflict. No separate create/cancel Idempotency-Key header. Cancel retry already CANCELLED is a no-op plus optional matching-owner release.
- Billing coordinates prepare-checkout, invoice insert, mark-paid and release directly over synchronous REST. Idempotency-Key is checkoutId stored on invoices. Replay matches orderId/staffId/paymentMethod/expectedTotal and returns the invoice before checking the old expectedOrderVersion. A different checkout for the same order must not create another invoice.
- Basic retry returns an existing invoice, never recharges and never automatically resumes missing mark-paid/release steps. Error after known invoice commit must include paymentRecorded=true and invoice/order/checkout identity for manual reconciliation. Ambiguous commit must not be treated as proof of no payment.
- Compensate only when the running request knows it is safe, no invoice exists and no insert/commit/concurrent request is unresolved. Never rollback payment after invoice commit or unlock on a timeout alone. Release for Order A must never release a table now owned by B.
- Do not implement Recovery Worker, automatic crash recovery, keyed mutex, lease, fencing, tombstone, distributed lock or durable execution-state persistence. Do not add replacement tracking tables or APIs. No checkout-progress endpoint, recovery DTO/state or HTTP 202. State rehydration by mapper remains ordinary persistence mapping, not crash recovery.
- Explicit MVP limit: partial failure, process crash and delayed request can leave data requiring manual reconciliation. Do not claim global ACID, exactly-once, automatic completion after restart or absolute distributed consistency.
- Final security/config choices: client-side logout; JWT RS256 expires in 30 minutes; password minimum 8 characters; pagination page=1/limit=20/max=100. Preserve role/account checks and internal caller authentication. Do not introduce sessions, refresh tokens or revocation storage.
- Revenue remains JSON integer. Compute/parse exact sums first, check safe-integer bounds before JavaScript number conversion, and return HTTP 500 REVENUE_OVERFLOW if any revenue response numeric field exceeds the limit. Never round or silently return strings.
- Validate input and auth server-side. Never commit Connection Strings, actual DATABASE_URL, .env, credentials, tokens or keys; placeholders only, no secrets in logs. Do not delete volumes or execute destructive migrations without explicit approval.

## 7. Coding workflow

1. Inspect existing files and relevant requirements before making changes. State the intended scope; keep edits focused on assigned service.
2. Follow existing language, package manager, lockfile, naming and formatter. Use kebab-case files, PascalCase classes, camelCase methods, UPPER_SNAKE_CASE enum values and approved ubiquitous language.
3. Implement the smallest useful domain behavior, application flow and adapters. Avoid generic base classes, unnecessary factories, event sourcing, CQRS or abstractions without a real need.
4. Preserve API compatibility; coordinate contract changes with affected service owners and update approved docs/tests. Do not invent final endpoints/schema where design is pending.
5. Add targeted tests; run existing relevant test/lint/typecheck scripts from the repository. Inspect package.json rather than assuming commands exist. For full local stack, use `docker compose up --build -d` only when appropriate and configuration is ready.
6. Review diff, report changed files, FR/UC covered, actual test commands/results, and unresolved issues. Do not claim successful execution unless verified. Do not commit/push or modify unrelated work unless asked.

## 8. Minimum testing expectations

- Domain unit: Money validation, Order state restrictions and nonempty checkout, Table transitions, immutable Invoice.
- Application unit: fake ports/repositories; product availability, expected authorization and failure handling.
- Integration: DB constraints, mapping round-trip, atomic table occupation/release, order version checks, HTTP adapters and auth.
- E2E: basic create/checkout replay, concurrent OPEN constraints, CAS, failures after invoice commit reported for manual reconciliation, matching-owner release, role enforcement, historical price and revenue overflow. No automatic crash-recovery acceptance requirement.

## 9. Definition of done

- Relevant FR/BR/UC satisfied; no unapproved feature or pattern.
- Dependency Rule and database ownership preserved.
- Errors, authorization and consistency handled at the appropriate boundaries.
- Tests executed where feasible; failures or unexecuted tests explicitly reported.
- No secrets, accidental destructive changes or uncoordinated API/schema changes.
- Documentation updated when approved behavior or contracts change.

## 10. Polyrepo documentation workflow

Each of the seven repositories must later have its own root AGENTS.md with local scope, owned service/frontend/infra responsibilities, commands discovered from actual files, required contracts and readable design references. infrastructure/AGENTS.md does not automatically govern sibling repos. Do not create application scaffolding merely to satisfy this document.

Prefer a sibling infrastructure clone opened within Codex's readable workspace: ../infrastructure/docs/. If only one repo is accessible, include a relevant docs/reference/ snapshot with source infrastructure commit and contract version; update it when approved contracts change. A remote link alone is insufficient when the file cannot be read. The canonical documentation remains infrastructure/docs/, not seven independently edited copies. See docs/clean-architecture/project_structure.md for the per-repository reading matrix.

All API changes start in infrastructure/docs/api-doc/: update Markdown, OpenAPI and integration flows together, coordinate provider/consumer versions and refresh local snapshots. Preserve endpoint compatibility and business rules. Final MVP decisions and accepted limitations are listed in the contract README; do not reintroduce removed reliability mechanisms or silently choose new behavior. Document the decision before implementing any affected feature.

## 11. References

- Clean Architecture: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
- NestJS DI: https://docs.nestjs.com/fundamentals/custom-providers
- Database per Service: https://microservices.io/patterns/data/database-per-service.html
- Detailed rationale and references are in the design documents above.

## Current phase — Project Initialization (28/11/2026)

The user has authorized technical NestJS scaffolding in the five sibling service repositories. Earlier documentation-only restrictions describe the preceding phase. Do not implement business logic, Domain Entities/States, repositories, database schema or actual migrations yet. Do not configure the shared Gateway/Compose or initialize frontend. Do not commit or push until review.

The GitHub repository and local clone are named infrastructure. Services use ../infrastructure/docs as the canonical readable source. Five independent Neon Projects each use the default database neondb; identical database names do not mean shared databases. DATABASE_URL is the runtime URL; DIRECT_DATABASE_URL is the direct endpoint for future migrations on that same owned project. Both are secrets. DB connections are disabled by default for standalone health scaffolding. GET /health is process liveness, not database readiness.
