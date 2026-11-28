# CSMS — Project Initialization report

Date: 28/11/2026. Canonical repository: [DUT-KTPM/infrastructure](https://github.com/DUT-KTPM/infrastructure), local folder `infrastructure`, per the user's corrected name. Changes are uncommitted and have not been pushed.

## Result and scope

Cloned five initially clean repositories into sibling folders; each original repository contained only README.md and .gitignore. Preserved their initial commits and remote URLs. Every service now has an independent NestJS/TypeScript technical scaffold, a service-specific AGENTS.md and a complete readable shared-design/OpenAPI snapshot with source manifest. No nested repository or shared source package was created.

Only GET /health and runtime Swagger are implemented. Domain/Application directories and business adapters are empty placeholders. No business logic, Domain Entities, State classes, actual ORM schema/repositories/migrations or auth implementation. No shared Nginx/Gateway/Compose or frontend initialization. The existing six-table SQL design remains reference documentation only.

## Shared versions

Node.js **24.21.0 LTS**, npm **11.19.0**, TypeScript **5.9.3**. Core/common/platform/testing NestJS **11.2.12**, Config **4.0.4**, Swagger **11.4.8**, Nest TypeORM integration **11.0.3**, TypeORM **0.3.31**, pg **8.23.1**. Jest **30.5.2** with ts-jest **29.4.15**, ESLint **10.16.0**, Prettier **3.10.1**. Exact direct versions and identical resolved dependency graphs are retained in each package-lock.json. Node version is pinned in .nvmrc/.node-version and Dockerfile. npm engine checks prevent accidental incompatible installation.

Node 24 remains an LTS branch in the [official release table](https://nodejs.org/en/about/previous-releases). The scaffold uses official NestJS [configuration](https://docs.nestjs.com/techniques/configuration), [validation](https://docs.nestjs.com/techniques/validation) and [OpenAPI](https://docs.nestjs.com/openapi/introduction) integration.

## Verification actually performed

| Repository | Port | npm install | Build | Lint | Format check | Jest | Live GET /health | Swagger |
|---|---:|---|---|---|---|---|---|---|
| user-service | 3001 | PASS | PASS | PASS | PASS | 18/18 | 200 | PASS |
| menu-service | 3002 | PASS | PASS | PASS | PASS | 18/18 | 200 | PASS |
| table-service | 3003 | PASS | PASS | PASS | PASS | 18/18 | 200 | PASS |
| order-service | 3004 | PASS | PASS | PASS | PASS | 18/18 | 200 | PASS |
| billing-service | 3005 | PASS | PASS | PASS | PASS | 18/18 | 200 | PASS |

Commands in every repository: `npm install --cache ../.init-work/npm-cache --no-fund --no-audit`, `npm run build`, `npm run lint`, `npm run format:check`, `npm test`. Four final Jest runs also used --json/--outputFile for local result capture. Total **90 tests across 15 suites**: each service has 11 configuration unit cases, 4 real Nest HTTP pipeline integration cases and 3 full-application E2E cases. No skipped test project.

Tests validate port/DB-flag rejection, DB-free startup, required/TLS-owned URL configuration, certificate verification, no schema synchronization/automatic migrations, separate direct migration options, DTO whitelisting/unknown-field rejection, error redaction, normalized 404 and runtime Swagger containing only health. Test-only controller/DTO never enters production AppModule. The five built processes were run concurrently on ports 3001–3005 with DATABASE_ENABLED=false and without DB URLs; each returned the expected service identity and 200 on /health and /docs, and its /docs-json contained only /health. Verification processes were stopped afterward.

Git candidate files (tracked plus untracked nonignored source) were scanned for credential-bearing PostgreSQL URLs, private keys and GitHub tokens. .env.example has blank DATABASE_URL/DIRECT_DATABASE_URL. No real secret was found. .env, key files, node_modules and dist are ignored; package-lock.json and .env.example remain reviewable. No actual Neon connection or migration was attempted. Per-file source hashes and local Markdown links were verified; all 39 official business OpenAPI operations and Business Rules remain unchanged. Reference DDL has six tables/one local FK and no duplicate column.

## Documentation conflicts resolved

- GitHub and local name are `infrastructure`; five service repository names match the actual DUT-KTPM remotes. Frontend remains the seventh planned repository, outside this initialization task.
- Five independent Neon Projects all use default `neondb`; service/project labels distinguish ownership, never a shared project/database. Updated architecture tables, deployment diagrams, DDD references, consistency sequences and SQL/ERD headings. Runtime uses DATABASE_URL; future migrations use DIRECT_DATABASE_URL on the same owned project/database.
- Replaced the preceding documentation-only phase restriction with the newly authorized technical initialization scope. Kept illustrative business file trees marked as future implementation.
- Distinguished DB-free /health liveness from eventual database readiness. Runtime Swagger does not present the 39 planned business operations as implemented. Business OpenAPI contracts remain unchanged.
- Removed duplicate invoices.checkout_id declaration in SQL DDL, Markdown DDL and ERD; kept the existing NOT NULL UNIQUE constraint, six tables and one local FK. No schema feature was added. Removed the pre-existing orphan image.png placeholder from knowledge.md so every copied Markdown reference resolves.
- PostgreSQL Docker fallback still requires separate local databases/roles if hosted on one offline server; neondb is the Neon convention per independent project. No automatic failover is added.

Business Rules, role boundaries, fixed categories, DDD/Clean Architecture/State Pattern, basic idempotency and accepted partial-failure/manual-reconciliation limits remain unchanged. Order AGENTS describes Aggregate Root, State, checkout lock, optimistic locking and stable Order ID retry; Billing AGENTS documents invoice replay and compensation boundaries for later implementation.

## Files and final workspace

See [complete file inventory](initialization_files.md), including the files created in each service and all shared documentation changes. Each service README documents install/build/run/test/container commands; docs/reference/SOURCE.md records provenance and refresh policy. Snapshot hashes include this reviewed working-tree update on top of source base commit `bdc67fae92d50cc7c50f3acb8be56df16f2c3fbb`, rather than incorrectly attributing it to an already published commit.

```text
CSMS-workspace/
├── infrastructure/       # DUT-KTPM/infrastructure; shared docs; Gateway/Compose still planned
├── user-service/         # :3001, independent Git/npm/lockfile/Dockerfile
├── menu-service/         # :3002
├── table-service/        # :3003
├── order-service/        # :3004
├── billing-service/      # :3005
└── frontend/             # planned; not cloned/initialized in this task
```

## Remaining limits and observed warnings

All requested local build/lint/test/health checks passed; no unresolved initialization error. Dockerfile build/run was not exercised because the Docker Engine pipe is unavailable on this machine. Neon connectivity, business contracts at runtime, database constraints/migrations and overall deployment have not been tested and belong to later approved implementation.

npm reported deprecated transitive packages (glob/node-abort-controller) and install-script notices for @scarf/scarf and @parcel/watcher. They did not prevent install/build/test. No optional install-script approval or dependency override was added; watch mode and Docker runtime are not claimed as tested. No npm audit was performed in this initialization verification. Existing source ownership and canonical documentation provenance are explicit; no further business/architecture decision is needed to review these scaffolds. User review is still pending, so no commit/push was made.
