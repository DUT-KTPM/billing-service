# billing-service

CSMS technical NestJS scaffold, port **3005**. No business APIs, Domain Entities, repositories, schema or migrations have been implemented.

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

Health response: `{"data":{"status":"ok","service":"billing-service"}}`. This is process liveness only, not DB readiness. Swagger UI: [localhost:3005/docs](http://localhost:3005/docs); JSON: /docs-json. Runtime Swagger contains only health. Official future business APIs remain in [the contract snapshot](docs/reference/docs/api-doc/README.md). No global /api prefix is added to health.

## Verify

```sh
npm run build
npm run lint
npm run format:check
npm test
```

Tests cover unit configuration boundaries, integrated validation/error filtering, and the complete DB-free health application. See [test/README.md](test/README.md).

## Architecture

- `src/domain`: entities, value objects, states, enums, repository interfaces, errors (empty in this phase).
- `src/application`: use-cases, dto input/output, ports (empty).
- `src/infrastructure`: config; persistence entities/mappers/repositories/migrations and external gateways/DTOs remain empty.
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

Scope limits: no business logic, actual database schema/migration, authentication implementation, recovery infrastructure or distributed framework. No automatic commit or push.
