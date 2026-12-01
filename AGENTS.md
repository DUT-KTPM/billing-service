# AGENTS.md — billing-service

## Current scope and authoritative sources

Current user-authorized scope: Billing Invoice domain, repository/gateway interfaces, checkout application flow, all five protected Billing endpoints, and PostgreSQL persistence for Billing's owned database. Implement ORM entity, mapper, TypeORM migration, repository queries/transactions, configuration/DI and isolated real DB tests with simple, readable code. New real Order/Table/User HTTP integrations, production seed data, and applying migrations to the user's Neon database remain outside this task. With DATABASE_ENABLED=true use the real repository; with false use the unavailable repository. Unconnected external adapters fail closed. Do not configure shared Nginx/Compose or initialize frontend. No automatic commit or push; user review is required.

Canonical design is GitHub DUT-KTPM/infrastructure, locally ../infrastructure/AGENTS.md and ../infrastructure/docs/. Read it when accessible. A full readable reference snapshot exists in docs/reference/ (including its AGENTS.md and all design docs), with source base commit and SHA-256 manifest in docs/reference/source-manifest.json. Read docs/reference/SOURCE.md first. Snapshots are references, not independently editable contracts or permission to implement illustrative design code. Later user instructions take precedence. Refresh canonical docs and all affected provider/consumer copies together when approved contracts change.

Before changes read requirements/ (all BR/FR/NFR), relevant use_cases/, strategic_ddd/, domain-model-design/, clean-architecture/, microservices-design/data_consistency.md and db-design/ under docs/reference/docs/. Read api-doc/api_conventions.md, integration_flows.md, README.md and these provider/consumer contracts: api-doc/billing_api.md + openapi/billing.openapi.yaml; api-doc/order_api.md + openapi/order.openapi.yaml; api-doc/table_api.md + openapi/table.openapi.yaml; api-doc/user_api.md + openapi/user.openapi.yaml. Order/Billing also read state-pattern-design/. OpenAPI wire contracts are authoritative; examples are not implementations.

## Business boundary and planned models

Own manual checkout coordination, immutable invoices and daily revenue (FR-B01–B07, UC-B01–B04, BR-B01–B07). Do not mutate Order or Table storage directly or implement an external payment gateway.

Invoice Aggregate Root, local Money, immutable InvoiceItemSnapshot, PaymentMethod CASH/BANK_TRANSFER; IInvoiceRepository. Staff manually confirms receipt. One invoice per order; invoice and line snapshots cannot be edited/deleted. Total equals sum of recorded unitPrice × quantity. Revenue comes only from saved invoices, including known partial downstream failure. Exact SUM/COUNT before JavaScript number conversion; any output field over MAX_SAFE_INTEGER returns HTTP 500 REVENUE_OVERFLOW. Successful revenue remains JSON integer.

## Database ownership

Only this service's independent Neon Project and its default database neondb. Owned business table: invoices, including immutable item snapshots in JSONB; TypeORM also maintains its technical migrations table. Identical neondb names across projects do not mean shared ownership. DATABASE_URL is runtime; DIRECT_DATABASE_URL is the non-pooler endpoint on the SAME owned project/database for explicit migration commands. Use TLS with certificate verification, synchronize:false, migrationsRun:false. Never access another service's database or create cross-service FK/ORM joins. Migration must match the canonical Billing SQL schema and must never run automatically at application startup. There is no production seed. Isolated DB tests use a separate local billing_test database and generated schemas; plaintext test connections are loopback-only, never a production TLS downgrade.

## API contracts and dependencies

Public: GET /api/billing/orders/{id}/preview and POST /api/billing/orders/{id}/checkout (STAFF only); GET /api/billing/invoices, /api/billing/invoices/{id}, /api/billing/revenue/daily (MANAGER only). No provider internal business endpoints in the approved Billing contract. No checkout-progress API.

Order for read/prepare-checkout/mark-paid/conditionally-safe abort; Table for matching-owner release; User for current auth-status. Billing coordinates synchronous REST directly. No broker, Saga framework or durable execution model.

Implemented HTTP boundary: protected STAFF preview/checkout and MANAGER invoice listing/detail/daily revenue; GET /health on 3005 and Swagger /docs, /docs-json remain public. PostgreSQL persistence is implemented and selected by DATABASE_ENABLED; checkout/current-account service lookup still require future adapters. Read APIs use committed invoices only and never call Order/Table. Health returns {data:{status:'ok',service:'billing-service'}} and checks process liveness only. Success envelopes {data}, paged lists {data,meta}; errors {error:{code,message,details}}; 204 has no body. Checkout DTO rejects missing/unknown properties and validates amounts, version, payment method and UUID identities. Read DTOs reject unknown query fields and invalid calendar dates/pagination; date filtering uses Asia/Ho_Chi_Minh day boundaries. List order is paidAt DESC then id DESC. Revenue repository aggregates and list counts are exact bigint before safe JSON number conversion.

Protected APIs enforce exact role/current ACTIVE status (fail closed) and JWT RS256 30-minute validity/issuer/audience/sub. JWT verifier lives in Infrastructure; guards/decorators in Presentation call plain Application authorization classes. Staff identity comes from verified JWT sub, never checkout body. UserGateway is unavailable at runtime until integration is authorized. Keep outbound X-Service-Name + X-Service-Token and caller allowlists when connecting HTTP adapters; Billing exposes no internal business routes. Pagination defaults page=1/limit=20/max=100.

## Clean Architecture and Dependency Rule

| Location | Contents | Allowed dependencies |
|---|---|---|
| src/domain | entities, value-objects, states, enums, repositories (interfaces), errors | Domain only, plain TypeScript |
| src/application | use-cases, dto (Input/Output), ports (gateway interfaces) | Application, Domain |
| src/infrastructure | config, persistence/entities/mappers/repositories/migrations, gateways, external-dtos | Infrastructure, Application, Domain |
| src/presentation | controllers, dto/requests/responses/internal, guards, decorators, filters | Presentation, Application; Domain types when necessary |
| src/app.module.ts, create-application.ts, main.ts | Composition Root/bootstrap/DI | Required layers |

Domain/Application never import NestJS, TypeORM, HTTP DTOs or concrete adapters. Repository interfaces belong to Domain; external service ports to Application. Only Infrastructure implements ORM repositories and outbound HTTP gateways. Controllers translate/validate HTTP and call Application; never call concrete persistence directly. Provider internal API DTOs belong to Presentation; outbound external-service DTOs belong to Infrastructure and are mapped to plain Application input/output. Do not import source/DTO classes from another repo. Technical service identity is injected at Composition Root, not imported by Presentation from Infrastructure.

No Domain BaseEntity. Optional BaseOrmEntity/AuditableOrmEntity are Infrastructure-only mapping helpers local to this service, never shared or TypeORM Active Record. No generic repository, event bus, CQRS or unapproved design pattern.

## Conventions and verification

Use Node.js 24.21.0 LTS, npm 11.19.0, pinned NestJS 11.2.12 and matching package-lock.json. Keep each repository independently installable/buildable; no root npm workspace/shared source. Files kebab-case, types/classes PascalCase, methods camelCase, enum values UPPER_SNAKE_CASE. Use .dto.ts for HTTP DTOs, Input/Output for Application types, .orm-entity.ts for mappings, .use-case.ts for use cases. DTOs never expose ORM objects/password hashes/secrets. DI tokens/factories belong at Composition Root.

Run npm ci with the reviewed lock, npm run build, npm run lint, npm run format:check and npm test. npm test runs Jest projects test/unit, test/integration, test/e2e; selectors are test:unit/test:integration/test:e2e. npm run test:db separately runs real PostgreSQL tests and requires BILLING_TEST_DATABASE_URL targeting a loopback database named billing_test (no query options). It never loads .env or falls back to DATABASE_URL. Tests create/drop only a generated schema inside that isolated DB. They verify migration up/down, mappings, constraints, concurrent inserts, repeatable-read pagination, exact SQL aggregates, transaction failure handling and runtime DI. External-service integration remains untested. Test-only adapters/routes never enter AppModule. Migration commands are migration:show/run/revert and require both runtime/direct URLs matching the same owned endpoint/project. Do not execute migration:revert on user data without explicit authorization.

## Prohibitions and accepted MVP limits

Do not commit .env, credentials, live connection strings, JWT keys/tokens or log their values. Only empty placeholders in .env.example. Do not enable synchronize or auto-run migrations. Do not share Domain/Infrastructure code, create nested Git repositories or add business features outside approved BR/UC.

Exactly six designed tables across five contexts. No order_operations, checkout_processes, table_release_records or aborted_checkouts. No Recovery Worker, automatic crash recovery, keyed mutex, lease, fencing, tombstone, Redis, broker, distributed lock, Saga framework or durable execution/progress API/state. Keep local transactions, optimistic/checkout locks, partial unique OPEN/table, invoice order/checkout uniqueness, atomic owner updates and basic idempotency for later implementation. No database transaction across REST. Payment already recorded is never charged again or automatically rolled back. Partial failure, process crash or delayed requests may require manual reconciliation; do not promise global ACID/exactly-once/automatic completion.

## Checkout and retry rules

Idempotency-Key UUID is checkoutId, persisted as invoices.checkout_id NOT NULL UNIQUE; invoices.order_id UNIQUE prevents a second invoice/order. Query invoice before prepare; same orderId/staffId/paymentMethod/expectedTotal returns existing Invoice 200 before checking obsolete expectedOrderVersion. Different replay payload returns IDEMPOTENCY_KEY_REUSED; a different checkout for an already invoiced order returns ORDER_ALREADY_PAID. UNIQUE races must be classified by reading committed data. Do not save request payload, progress or expected preview version in extra tables.

New checkout: prepare Order → verify locked snapshot total → insert invoice in local transaction → mark-paid → release, then 201. Replay only returns invoice; never charge again or automatically rerun incomplete downstream steps. Compensation only when certainly safe before invoice commit and no unresolved insert/commit/concurrent request remains. Never infer unpaid from timeout. After known invoice commit, keep invoice and report 503 DEPENDENCY_UNAVAILABLE with paymentRecorded=true, invoiceId/orderId/checkoutId/manualReconciliationRequired=true. Do not rollback payment or add automatic crash recovery. Manual reconciliation may be necessary.
