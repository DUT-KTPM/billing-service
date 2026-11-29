# billing-service

CSMS NestJS base flow, port **3005**. Includes health and
`GET /api/billing/orders/{id}/preview`, backed by Order's internal HTTP API.
Authentication is not implemented yet; this is not the complete protected
business API. Invoice persistence, schema and migrations are not implemented.

Set `ORDER_SERVICE_URL` to the Order origin (locally `http://localhost:3004`) and
`ORDER_SERVICE_TOKEN` to the internal token accepted by Order for caller `billing`.
Put actual values only in your local environment. Keep `DATABASE_ENABLED=false`.
Requests call `GET /internal/orders/{id}` with `X-Service-Name: billing` and
`X-Service-Token`. The timeout is five seconds; requests are not retried.
Missing configuration, network errors and invalid upstream responses return
`503 DEPENDENCY_UNAVAILABLE`. Only Order's explicit `404 ORDER_NOT_FOUND` maps to
an absent order; malformed input UUIDs return `400 VALIDATION_ERROR` locally.

Flow: Controller → PreviewOrderUseCase → OrderGateway (HttpOrderGateway) → Order.
After reading the snapshot, the use case calls Domain's calculatePaymentPreview,
which validates eligibility and uses Money to calculate exact totals. Application
and Domain do not import NestJS or HTTP adapters. AppModule wires the dependencies.
No fake gateway, database access, checkout, Table calls or auth guards are added.
Tests were not run for this base-flow change. Real Order integration coverage
remains future work.

## Install and run

Use Node.js **24.21.0 LTS** and npm **11.19.0** (see .nvmrc/.node-version/package.json). All five services pin the same dependencies and retain package-lock.json.

```sh
npm install
cp .env.example .env
npm run start:dev
```

On PowerShell use `Copy-Item .env.example .env`. DATABASE_ENABLED=false by default: no database or credentials needed.

```sh
npm run build
npm run start:prod
curl http://localhost:3005/health
```

Health response: `{"data":{"status":"ok","service":"billing-service"}}`. This is process liveness only, not DB readiness. Swagger UI: [localhost:3005/docs](http://localhost:3005/docs); JSON: /docs-json. Runtime Swagger lists health and the learning preview route. Official future business APIs remain in [the contract snapshot](docs/reference/docs/api-doc/README.md). No global /api prefix is added to health.

## Verify

```sh
npm run build
npm run lint
npm run format:check
npm test
```

Tests cover unit configuration boundaries, integrated validation/error filtering, and the complete DB-free health application. See [test/README.md](test/README.md).

## Architecture

- `src/domain`: Money, preview eligibility/calculation and domain errors.
- `src/application`: preview use case, output type and Order gateway port; independent of NestJS.
- `src/infrastructure`: config and HttpOrderGateway; persistence is not implemented.
- `src/presentation`: health controller/response DTO and global exception filter; request/internal DTOs, guards/decorators remain empty.
- `src/app.module.ts`, `src/create-application.ts`, `src/main.ts`: Composition Root.
- `test/unit`, `test/integration`, `test/e2e`: separate Jest projects.

Domain/Application must stay independent of NestJS/ORM/HTTP DTOs. No Domain BaseEntity or shared code package. See [AGENTS.md](AGENTS.md).

## Database configuration

This service owns one independent Neon Project and its default **neondb**; each other service has its own project/credentials even though the database name is identical. Set DATABASE_ENABLED=true and a local DATABASE_URL only when intentionally checking your owned project. Neon requires TLS; configuration verifies certificates and rejects non-TLS URLs. synchronize and migrationsRun are always false. No schema creation occurs. DIRECT_DATABASE_URL is the non-pooler URL to the same owned project/neondb, reserved for future explicit migrations; createMigrationOptions only builds options, it does not run migrations. There is no migration CLI/script or migration yet.

.env.example contains empty placeholders; never commit real .env, URLs, keys or tokens. Startup errors are redacted. PostgreSQL Docker remains an explicitly configured offline fallback in the overall design; it is not provisioned here. This initialization config intentionally targets Neon/neondb; a later approved offline configuration must preserve separate local databases/roles.

## Container

```sh
docker build -t csms-billing-service .
docker run --rm -p 3005:3005 -e DATABASE_ENABLED=false csms-billing-service
```

The Dockerfile uses the same pinned Node version, separate build/runtime stages and a non-root runtime. Supply secrets only at runtime. No Nginx or overall Compose is configured in this phase.

## Canonical design

[../infrastructure/docs](../infrastructure/docs/project_structure.md) in GitHub repository [DUT-KTPM/infrastructure](https://github.com/DUT-KTPM/infrastructure) is authoritative. A complete readable snapshot is in [docs/reference](docs/reference/SOURCE.md), including all five OpenAPI files and dependencies' contracts. Its manifest records the source base commit plus per-file SHA-256 for the reviewed uncommitted changes. Update canonical documents first and refresh snapshots together; do not edit a copied contract independently. Design SQL under docs/reference is reference documentation, never an executable application migration.

Current base scope adds Domain preview calculation and an HTTP Order gateway. No actual database schema/migration, authentication implementation, recovery infrastructure or distributed framework. No automatic commit or push.
