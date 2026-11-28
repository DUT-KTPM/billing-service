# CSMS — Project Initialization file inventory

Date: 28/11/2026. All paths below are repository-relative. No commit/push was made. The five existing README.md/.gitignore files were updated; remaining service files listed below were created. Existing Git metadata was preserved. Runtime node_modules/dist are local ignored artifacts, not reviewable source.

## The same file layout in each service repository

Applies independently to user-service, menu-service, table-service, order-service and billing-service. Content varies for service identity, port, AGENTS business scope and lockfile root name; resolved dependency graphs are identical. Empty layer directories contain only .gitkeep.

- `.dockerignore`
- `.env.example`
- `.gitignore`
- `.node-version`
- `.npmrc`
- `.nvmrc`
- `.prettierignore`
- `.prettierrc.json`
- `AGENTS.md`
- `Dockerfile`
- `README.md`
- `eslint.config.mjs`
- `jest.config.cjs`
- `nest-cli.json`
- `package-lock.json`
- `package.json`
- `src/app.module.ts`
- `src/application/dto/.gitkeep`
- `src/application/ports/.gitkeep`
- `src/application/use-cases/.gitkeep`
- `src/create-application.ts`
- `src/domain/entities/.gitkeep`
- `src/domain/enums/.gitkeep`
- `src/domain/errors/.gitkeep`
- `src/domain/repositories/.gitkeep`
- `src/domain/states/.gitkeep`
- `src/domain/value-objects/.gitkeep`
- `src/infrastructure/config/database.config.ts`
- `src/infrastructure/config/environment.ts`
- `src/infrastructure/config/service.config.ts`
- `src/infrastructure/external-dtos/.gitkeep`
- `src/infrastructure/gateways/.gitkeep`
- `src/infrastructure/persistence/entities/.gitkeep`
- `src/infrastructure/persistence/mappers/.gitkeep`
- `src/infrastructure/persistence/migrations/.gitkeep`
- `src/infrastructure/persistence/repositories/.gitkeep`
- `src/main.ts`
- `src/presentation/controllers/health.controller.ts`
- `src/presentation/decorators/.gitkeep`
- `src/presentation/dto/internal/.gitkeep`
- `src/presentation/dto/requests/.gitkeep`
- `src/presentation/dto/responses/health-response.dto.ts`
- `src/presentation/filters/global-exception.filter.ts`
- `src/presentation/guards/.gitkeep`
- `test/README.md`
- `test/e2e/health.spec.ts`
- `test/integration/http-boundary.spec.ts`
- `test/unit/configuration.spec.ts`
- `tsconfig.build.json`
- `tsconfig.json`

## Reference snapshots in all five service repositories

Each service also has `docs/reference/SOURCE.md`, `docs/reference/source-manifest.json` and exact copies of the following canonical files. Relative directory layout is preserved so references remain readable. Full shared documents were copied to keep independent checkouts self-contained; each AGENTS.md provides a focused service reading matrix. Existing reference DDL is documentation only, not an application migration.

- `docs/reference/AGENTS.md`
- `docs/reference/README.md`
- `docs/reference/docs/api-doc/README.md`
- `docs/reference/docs/api-doc/api_conventions.md`
- `docs/reference/docs/api-doc/billing_api.md`
- `docs/reference/docs/api-doc/health_api.md`
- `docs/reference/docs/api-doc/integration_flows.md`
- `docs/reference/docs/api-doc/menu_api.md`
- `docs/reference/docs/api-doc/openapi/billing.openapi.yaml`
- `docs/reference/docs/api-doc/openapi/menu.openapi.yaml`
- `docs/reference/docs/api-doc/openapi/order.openapi.yaml`
- `docs/reference/docs/api-doc/openapi/table.openapi.yaml`
- `docs/reference/docs/api-doc/openapi/user.openapi.yaml`
- `docs/reference/docs/api-doc/order_api.md`
- `docs/reference/docs/api-doc/table_api.md`
- `docs/reference/docs/api-doc/user_api.md`
- `docs/reference/docs/architecture_review.md`
- `docs/reference/docs/clean-architecture/clean_architecture_design.md`
- `docs/reference/docs/clean-architecture/project_structure.md`
- `docs/reference/docs/db-design/database_diagrams.md`
- `docs/reference/docs/db-design/database_overview.md`
- `docs/reference/docs/db-design/database_schema.md`
- `docs/reference/docs/db-design/database_schema.sql`
- `docs/reference/docs/domain-model-design/class_diagrams.md`
- `docs/reference/docs/domain-model-design/domain_models.md`
- `docs/reference/docs/initialization_files.md`
- `docs/reference/docs/knowledge.md`
- `docs/reference/docs/microservices-design/data_consistency.md`
- `docs/reference/docs/microservices-design/deployment_design.md`
- `docs/reference/docs/microservices-design/interservice_communication.md`
- `docs/reference/docs/microservices-design/microservices_architecture.md`
- `docs/reference/docs/project_initialization.md`
- `docs/reference/docs/project_structure.md`
- `docs/reference/docs/requirements/business_rules.md`
- `docs/reference/docs/requirements/functional_requirements.md`
- `docs/reference/docs/requirements/non_functional_requirements.md`
- `docs/reference/docs/requirements/tongquan.md`
- `docs/reference/docs/state-pattern-design/order_state_implementation.md`
- `docs/reference/docs/state-pattern-design/state_pattern_design.md`
- `docs/reference/docs/strategic_ddd/context_mapping.md`
- `docs/reference/docs/strategic_ddd/domain_analysis.md`
- `docs/reference/docs/strategic_ddd/ubiquitous_language.md`
- `docs/reference/docs/use_cases/use_case_diagrams.md`
- `docs/reference/docs/use_cases/use_case_list.md`
- `docs/reference/docs/use_cases/use_case_specifications.md`

## Canonical infrastructure files changed/created

- `AGENTS.md`
- `README.md`
- `docs/api-doc/README.md`
- `docs/api-doc/health_api.md`
- `docs/api-doc/integration_flows.md`
- `docs/architecture_review.md`
- `docs/clean-architecture/clean_architecture_design.md`
- `docs/clean-architecture/project_structure.md`
- `docs/db-design/database_diagrams.md`
- `docs/db-design/database_overview.md`
- `docs/db-design/database_schema.md`
- `docs/db-design/database_schema.sql`
- `docs/domain-model-design/domain_models.md`
- `docs/initialization_files.md`
- `docs/knowledge.md`
- `docs/microservices-design/data_consistency.md`
- `docs/microservices-design/deployment_design.md`
- `docs/microservices-design/microservices_architecture.md`
- `docs/project_initialization.md`
- `docs/project_structure.md`
- `docs/requirements/tongquan.md`
- `docs/state-pattern-design/order_state_implementation.md`

Outside Git repositories: workspace-root `AGENTS.md` and `README.md` were updated to authorize this initialization phase, keep the corrected infrastructure folder name and point to sibling guidance. No workspace Git/npm monorepo was created. Local .init-work holds temporary verification scripts/cache/results outside the repositories.
