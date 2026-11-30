# billing-service

Billing on NestJS, port **3005**, using Clean Architecture. This phase implements Billing independently; there is no invoice database, schema or migration and no new real User/Order checkout/Table integration.

## Implemented

- Immutable `Invoice` and `InvoiceItemSnapshot`, `PaymentMethod` CASH/BANK_TRANSFER and exact integer `Money` calculations.
- Domain `IInvoiceRepository` interface with atomic insert/commit and unique order/checkout contracts.
- Application ports for Order read/checkout, Table owner-matching release, User current account, token verification, invoice IDs and clock.
- `CheckoutOrderUseCase`: find existing invoice, prepare Order, validate locked snapshot and total, insert invoice, mark paid, release Table.
- Protected `GET /api/billing/orders/{id}/preview` and `POST /api/billing/orders/{id}/checkout` (STAFF only).
- Public `/health`, `/docs` and `/docs-json`. Invoice history/detail and daily revenue remain future work.

Runtime persistence, User lookup and checkout Order/Table adapters deliberately return `503 DEPENDENCY_UNAVAILABLE`. They do not store payments in memory or trust sample users. The existing preview HTTP Order gateway is retained, but protected preview also requires a real current-account adapter before it can succeed in the running application. Only tests supply fake ports.

## Authentication and authorization

`JwtAuthGuard` calls plain Application `AuthenticateUser`, which uses the Infrastructure RS256 verifier. The verifier checks a configured RSA public key (at least 2048 bits), RS256 signature, issuer `csms-user-service`, audience `csms-api`, UUID subject, expiry and 1800-second lifetime. It never follows token-supplied key URLs. Set `JWT_PUBLIC_KEY` locally to the User Service public PEM key; literal backslash-n sequences are accepted. No private signing key belongs in Billing.

`RolesGuard` calls `AuthorizeUser` through `UserGateway` for current role/status on every protected request. STAFF and MANAGER are independent roles. Locked accounts return `403 ACCOUNT_LOCKED`; wrong roles return `403 FORBIDDEN`; missing accounts return `401 UNAUTHORIZED`; unavailable verification returns `503`. The running app fails closed until User integration is supplied.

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

## Architecture

- Domain: business objects, Money and repository contract; plain TypeScript.
- Application: use cases, authorization, input/output and dependency ports; no NestJS/TypeORM.
- Infrastructure: JWT verification, existing preview HTTP gateway, configuration and explicitly unavailable adapters.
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

On PowerShell use `Copy-Item .env.example .env`. Keep `DATABASE_ENABLED=false`. Put actual credentials only in local environment, never source control or logs. Tests require no database or running external service; test signing keys are generated in memory. See [test/README.md](test/README.md).

## Database and existing preview adapter

Billing owns an independent Neon Project/database `neondb`. Runtime database configuration remains optional with verified TLS, `synchronize:false` and `migrationsRun:false`; no persistence entity or migration is implemented. `DIRECT_DATABASE_URL` is reserved for future explicit migrations on the same owned project. No other service database may be accessed.

The retained preview adapter uses `ORDER_SERVICE_URL` and `ORDER_SERVICE_TOKEN` to call `GET /internal/orders/{id}` with caller `billing`, a five-second timeout and no automatic retries. Missing configuration/network errors/invalid upstream responses become 503; only explicit upstream `404 ORDER_NOT_FOUND` means an absent Order.

## Container and design reference

The existing multi-stage Dockerfile runs as non-root; supply configuration at runtime. No shared Compose/Gateway changes are part of this phase. Authoritative contracts are in [../infrastructure/docs](../infrastructure/docs/project_structure.md), with a read-only snapshot under [docs/reference](docs/reference/SOURCE.md). This phase does not change the shared contracts or reference snapshots.
