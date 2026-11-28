# AGENTS.md — billing-service

## Current scope and authoritative sources

Project Initialization only: technical NestJS scaffold with GET /health, validation/error handling, configuration and tests. Do not implement business logic, Domain Entities/States, repository implementations, schema or actual migrations until separately requested. Do not configure shared Nginx/Compose or initialize frontend. No automatic commit or push; user review is required.

Canonical design is GitHub DUT-KTPM/infrastructure, locally ../infrastructure/AGENTS.md and ../infrastructure/docs/. Read it when accessible. A full readable reference snapshot exists in docs/reference/ (including its AGENTS.md and all design docs), with source base commit and SHA-256 manifest in docs/reference/source-manifest.json. Read docs/reference/SOURCE.md first. Snapshots are references, not independently editable contracts or permission to implement illustrative design code. Later user instructions take precedence. Refresh canonical docs and all affected provider/consumer copies together when approved contracts change.

Before changes read requirements/ (all BR/FR/NFR), relevant use_cases/, strategic_ddd/, domain-model-design/, clean-architecture/, microservices-design/data_consistency.md and db-design/ under docs/reference/docs/. Read api-doc/api_conventions.md, integration_flows.md, README.md and these provider/consumer contracts: api-doc/billing_api.md + openapi/billing.openapi.yaml; api-doc/order_api.md + openapi/order.openapi.yaml; api-doc/table_api.md + openapi/table.openapi.yaml; api-doc/user_api.md + openapi/user.openapi.yaml. Order/Billing also read state-pattern-design/. OpenAPI wire contracts are authoritative; examples are not implementations.

## Business boundary and planned models

Own manual checkout coordination, immutable invoices and daily revenue (FR-B01–B07, UC-B01–B04, BR-B01–B07). Do not mutate Order or Table storage directly or implement an external payment gateway.

Invoice Aggregate Root, local Money, immutable InvoiceItemSnapshot, PaymentMethod CASH/BANK_TRANSFER; IInvoiceRepository. Staff manually confirms receipt. One invoice per order; invoice and line snapshots cannot be edited/deleted. Total equals sum of recorded unitPrice × quantity. Revenue comes only from saved invoices, including known partial downstream failure. Exact SUM/COUNT before JavaScript number conversion; any output field over MAX_SAFE_INTEGER returns HTTP 500 REVENUE_OVERFLOW. Successful revenue remains JSON integer.

## Database ownership

Only this service's independent Neon Project and its default database neondb. Planned tables: invoices. Identical neondb names across projects do not mean shared ownership. DATABASE_URL is runtime; DIRECT_DATABASE_URL is the direct endpoint on the SAME owned project/database for future migrations. Use TLS with certificate verification, synchronize:false, migrationsRun:false. Never access another service's database or create cross-service FK/ORM joins. No real ORM entity/schema/migration in this phase. Local PostgreSQL is an explicit future offline fallback only, with separate databases and roles.

## API contracts and dependencies

Public: GET /api/billing/orders/{id}/preview and POST /api/billing/orders/{id}/checkout (STAFF only); GET /api/billing/invoices, /api/billing/invoices/{id}, /api/billing/revenue/daily (MANAGER only). No provider internal business endpoints in the approved Billing contract. No checkout-progress API.

Order for read/prepare-checkout/mark-paid/conditionally-safe abort; Table for matching-owner release; User for current auth-status. Billing coordinates synchronous REST directly. No broker, Saga framework or durable execution model.

These are planned APIs only; initialization implements GET /health on 3005 and Swagger /docs, /docs-json. Health returns {data:{status:'ok',service:'billing-service'}} and checks process liveness only. Runtime Swagger must not claim business endpoints are implemented. Future success envelopes {data}, paged lists {data,meta}; errors {error:{code,message,details}}; 204 has no body. PATCH User/Product/Table information rejects empty {} and unknown properties (minProperties:1, additionalProperties:false); optional fields alone do not enforce nonempty PATCH. Do not implement business DTOs now.

Protected APIs must enforce exact role/current ACTIVE status (fail closed), JWT RS256 30-minute validity/issuer/audience/sub and internal X-Service-Name + X-Service-Token caller allowlists. Do not implement authentication during initialization or expose internal routes via Gateway. Pagination defaults page=1/limit=20/max=100.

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

Run npm install (npm ci when using the reviewed lock), npm run build, npm run lint, npm run format:check and npm test. npm test runs Jest projects test/unit, test/integration, test/e2e; selectors are test:unit/test:integration/test:e2e. Current integration tests exercise a test-only HTTP controller and global pipeline; current E2E proves DB-free health/Swagger. Test-only routes must never enter AppModule. Future Domain tests use pure TypeScript, Application tests fake ports, DB integration uses a separately authorized isolated owned DB. Do not claim business/concurrency/Neon tests have passed at initialization.

## Prohibitions and accepted MVP limits

Do not commit .env, credentials, live connection strings, JWT keys/tokens or log their values. Only empty placeholders in .env.example. Do not enable synchronize or auto-run migrations. Do not share Domain/Infrastructure code, create nested Git repositories or add business features outside approved BR/UC.

Exactly six designed tables across five contexts. No order_operations, checkout_processes, table_release_records or aborted_checkouts. No Recovery Worker, automatic crash recovery, keyed mutex, lease, fencing, tombstone, Redis, broker, distributed lock, Saga framework or durable execution/progress API/state. Keep local transactions, optimistic/checkout locks, partial unique OPEN/table, invoice order/checkout uniqueness, atomic owner updates and basic idempotency for later implementation. No database transaction across REST. Payment already recorded is never charged again or automatically rolled back. Partial failure, process crash or delayed requests may require manual reconciliation; do not promise global ACID/exactly-once/automatic completion.

## Checkout and retry guidance for the next implementation phase

Idempotency-Key UUID is checkoutId, persisted as invoices.checkout_id NOT NULL UNIQUE; invoices.order_id UNIQUE prevents a second invoice/order. Query invoice before prepare; same orderId/staffId/paymentMethod/expectedTotal returns existing Invoice 200 before checking obsolete expectedOrderVersion. Different replay payload returns IDEMPOTENCY_KEY_REUSED; a different checkout for an already invoiced order returns ORDER_ALREADY_PAID. UNIQUE races must be classified by reading committed data. Do not save request payload, progress or expected preview version in extra tables.

New checkout: prepare Order → verify locked snapshot total → insert invoice in local transaction → mark-paid → release, then 201. Replay only returns invoice; never charge again or automatically rerun incomplete downstream steps. Compensation only when certainly safe before invoice commit and no unresolved insert/commit/concurrent request remains. Never infer unpaid from timeout. After known invoice commit, keep invoice and report 503 DEPENDENCY_UNAVAILABLE with paymentRecorded=true, invoiceId/orderId/checkoutId/manualReconciliationRequired=true. Do not rollback payment or add automatic crash recovery. Manual reconciliation may be necessary.
