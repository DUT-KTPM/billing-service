# billing-service

Billing on NestJS, port **3005**, using Clean Architecture. Billing includes PostgreSQL persistence, TypeORM migration and internal HTTP gateways for User, Order and Table.

## Implemented

- Immutable `Invoice` and `InvoiceItemSnapshot`, `PaymentMethod` CASH/BANK_TRANSFER and exact integer `Money` calculations.
- Domain `IInvoiceRepository` interface with atomic insert/commit and unique order/checkout contracts.
- `InvoiceOrmEntity`, explicit Domain/ORM mapper, initial invoices migration and `PostgresInvoiceRepository` for inserts, identity lookups, pagination and exact daily aggregates.
- Application ports for Order read/checkout, Table owner-matching release, User current account, token verification, invoice IDs and clock.
- `CheckoutOrderUseCase`: find existing invoice, prepare Order, validate locked snapshot and total, insert invoice, mark paid, release Table.
- Protected `GET /api/billing/orders/{id}/preview` and `POST /api/billing/orders/{id}/checkout` (STAFF only).
- `ListInvoicesUseCase`, `GetInvoiceUseCase`, `GetDailyRevenueUseCase` and protected MANAGER invoice history/detail and daily revenue endpoints.
- Public `/health`, `/docs` and `/docs-json`, with Billing success/error schemas and status codes.

With `DATABASE_ENABLED=true`, all Billing use cases share the PostgreSQL repository. With `false`, persistence returns `503 DEPENDENCY_UNAVAILABLE`. All protected routes require a configured User endpoint. Preview also requires Order, and a new checkout requires Order, Table and Billing PostgreSQL.

## Authentication and authorization

`JwtAuthGuard` calls plain Application `AuthenticateUser`, which uses the Infrastructure RS256 verifier. The verifier checks a configured RSA public key (at least 2048 bits), RS256 signature, issuer `csms-user-service`, audience `csms-api`, UUID subject, expiry and 1800-second lifetime. It never follows token-supplied key URLs. Set `JWT_PUBLIC_KEY` locally to the User Service public PEM key; literal backslash-n sequences are accepted. No private signing key belongs in Billing.

`RolesGuard` calls `AuthorizeUser` through `UserGateway` for current role/status on every protected request. STAFF and MANAGER are independent roles. Locked accounts return `403 ACCOUNT_LOCKED`; wrong roles return `403 FORBIDDEN`; missing accounts return `401 UNAUTHORIZED`; unavailable verification returns `503`.

Checkout staffId comes only from verified JWT sub. Role headers and token role claims cannot override the current User account. Health and Swagger remain public; Billing provides no internal business endpoints needing an inbound service-token guard.

## Checkout contract

Send a UUID `Idempotency-Key` header and body:

```json
{
  "paymentMethod": "CASH",
  "expectedOrderVersion": 1,
  "expectedTotal": 60000
}
```

The path orderId, header checkoutId, method, total and version are validated. Unknown body fields (including staffId) are rejected. A new completed checkout returns `201 {data: Invoice}`. A matching replay returns `200 {data: Invoice}` before checking the old preview version, without repeating mark-paid/release. Changed order/staff/method/total with the same key returns `409 IDEMPOTENCY_KEY_REUSED`; another key for an invoiced order returns `409 ORDER_ALREADY_PAID`. Confirmed unique insert conflicts are classified by reading committed data.

Invoice snapshots and totals are created from the locked Order snapshot, never a client-provided item list. After a known invoice commit, a downstream failure returns `503` with `paymentRecorded=true`, invoiceId/orderId/checkoutId and `manualReconciliationRequired=true`. The invoice remains recorded. An ambiguous insert/commit returns `503` without asserting whether payment was recorded; preserve the same key for retry/manual reconciliation.

There is no automatic compensation: the current request cannot prove no concurrent checkout write is unresolved, so it never calls abort after an error or amount mismatch. Amount mismatch returns `409 PAYMENT_AMOUNT_CHANGED` with reconciliation identity; the Order lock may require manual reconciliation. The abort port documents the safety requirement for future integrations. There are no cross-service transactions, background recovery, progress tables or automatic continuation on replay.

## Invoice history and daily revenue

All three read endpoints require a current ACTIVE MANAGER; STAFF cannot access them.

- `GET /api/billing/invoices?date=YYYY-MM-DD&page=1&limit=20`: optional date, page 1..2147483647, limit 1..100. Returns `{data: Invoice[], meta: {page, limit, total}}`. Sort by paidAt descending, then id descending for equal timestamps. Empty/out-of-range pages return an empty array with the matching total.
- `GET /api/billing/invoices/{id}`: returns `{data: Invoice}` or `404 INVOICE_NOT_FOUND`.
- `GET /api/billing/revenue/daily?date=YYYY-MM-DD`: required calendar date. Returns `{data: {date, timezone, totalRevenue, invoiceCount, cashRevenue, bankTransferRevenue}}`. Empty days return zero totals.

Dates are validated as real calendar dates. Filtering and aggregation use the same inclusive-start/exclusive-end UTC range for a day in `Asia/Ho_Chi_Minh`, independent of the server timezone. Unknown query fields and invalid pagination are rejected with 400.

Repository aggregate values and list counts remain `bigint` until checked before JSON conversion. Every revenue numeric field must fit `Number.MAX_SAFE_INTEGER`; overflow returns `500 REVENUE_OVERFLOW`. Unexpected internal errors remain redacted. The PostgreSQL repository computes SUM/COUNT in SQL, casts exact results to text and then converts to bigint, including sums beyond PostgreSQL BIGINT range. List count and rows use one REPEATABLE READ transaction. Every recorded invoice counts, including a payment whose downstream mark-paid/release failed.

The shared repository provider in `app.module.ts` is used by checkout and all read use cases. `insert()` resolves only after confirmed local commit; only a confirmed order/checkout unique conflict followed by successful rollback throws `InvoiceConflictError`. A lost commit acknowledgement remains an unknown outcome. Inserts never update an existing invoice. The mapper checks the stored total against immutable item snapshots when loading an invoice.

## Architecture

- Domain: business objects, Money and repository contract; plain TypeScript.
- Application: use cases, authorization, input/output and dependency ports; no NestJS/TypeORM.
- Infrastructure: PostgreSQL entity/mapper/migration/repository, JWT verification, internal HTTP gateways and configuration.
- Presentation: request validation, guards/decorators, controllers and centralized error-to-HTTP mapping.
- Composition Root: `app.module.ts`, `create-application.ts`, `main.ts` wire concrete dependencies.

See [CONTEXT.md](CONTEXT.md) for domain vocabulary and [AGENTS.md](AGENTS.md) for scope. No generic repositories, CQRS, broker or Saga framework.

## Install and verify

Repository toolchain: Node.js **24.21.0 LTS**, npm **11.19.0**, pinned dependencies and package-lock.json.

```sh
npm ci
npm run build
npm run lint
npm run format:check
npm test
npm run start:dev
```

On PowerShell use `Copy-Item .env.example .env`. Keep `DATABASE_ENABLED=false` for standalone startup, or follow the DB setup below. Put actual credentials only in local environment, never source control or logs. `npm test` requires no database or running external service; `npm run test:db` separately requires an isolated local PostgreSQL database. See [test/README.md](test/README.md).

## Database

Billing owns an independent Neon Project/database `neondb`. Runtime configuration uses verified TLS, `synchronize:false` and `migrationsRun:false`. No other service database may be accessed. The owned business table is `invoices`; the migration also uses TypeORM's technical `migrations` table. Invoice lines are JSONB, with no separate invoice-items/revenue/progress table or foreign keys to other services.

To prepare the owned Neon database:

1. Set `DATABASE_URL` locally to Billing's runtime TLS endpoint and `DIRECT_DATABASE_URL` to its non-pooler endpoint, both on the same project and `neondb`. Migration configuration checks that the hosts match after removing the pooler suffix; it never falls back to the runtime endpoint.
2. Run `npm run migration:show`, then `npm run migration:run`. These commands build and load the compiled TypeORM DataSource. They read `.env` if present; existing process environment takes precedence. Migration execution is explicit and transactional.
3. Set `DATABASE_ENABLED=true` and start Billing. No migration or schema synchronization occurs during startup.

`npm run migration:revert` undoes the latest migration; the initial down migration **drops invoices and its data**. Use only when explicitly intended on the correct database. No migration has been applied to Neon as part of implementing this code. There is no production seed; an empty database legitimately returns empty history and zero revenue.

For DB verification, use a separate local PostgreSQL 16 database named `billing_test` and set `BILLING_TEST_DATABASE_URL` in the shell, then run `npm run test:db`. The tests require a loopback connection with no URL query options, never read `.env`, and never use `DATABASE_URL`. Each run creates and removes its own generated schema. Docker is optional tooling for supplying the temporary PostgreSQL server; it is not required by the application or repository.

## Internal HTTP configuration

| Settings | Calls |
| --- | --- |
| `USER_SERVICE_URL`, `USER_SERVICE_TOKEN` | `GET /internal/users/{id}/auth-status` |
| `ORDER_SERVICE_URL`, `ORDER_SERVICE_TOKEN` | Order read, prepare-checkout, mark-paid and abort-checkout |
| `TABLE_SERVICE_URL`, `TABLE_SERVICE_TOKEN` | `POST /internal/tables/{id}/release` |

Use the internal service origins and the token each receiver accepts for `X-Service-Name: billing`. Supply the User public key as `JWT_PUBLIC_KEY`. Calls use a five-second timeout, reject redirects and never retry automatically. Missing configuration, unexpected upstream status or invalid response data returns 503. Checkout prepare errors that are part of Billing's public contract retain their business codes. The use case preserves committed invoices and reports reconciliation details if mark-paid or release fails.

## Container and design reference

The existing multi-stage Dockerfile runs as non-root; supply configuration at runtime. No shared Compose/Gateway changes are part of this phase. Authoritative contracts are in [../infrastructure/docs](../infrastructure/docs/project_structure.md), with a read-only snapshot under [docs/reference](docs/reference/SOURCE.md). This phase does not change the shared contracts or reference snapshots.
