# CSMS — Technical initialization endpoints

These endpoints describe the implemented technical scaffold only. The five business OpenAPI specifications in this directory remain the approved contracts for future implementation; their business endpoints are not implemented in initialization.

| Service | Local port | Liveness |
|---|---:|---|
| user-service | 3001 | GET /health |
| menu-service | 3002 | GET /health |
| table-service | 3003 | GET /health |
| order-service | 3004 | GET /health |
| billing-service | 3005 | GET /health |

GET /health requires no authentication and returns HTTP 200 with `{ "data": { "status": "ok", "service": "user-service" } }` (the actual service name varies). It checks the HTTP process, not database or downstream readiness. `DATABASE_ENABLED=false` is the default; no credentials or DB connection are needed. Do not interpret this response as confirmation of business functionality or distributed consistency.

Swagger UI is at `/docs`; runtime OpenAPI JSON is at `/docs-json` and contains only `/health`. Swagger reflects implementation, while the checked-in business specifications reflect the approved future contract. There is no global `/api` prefix on health. Local direct ports are for initialization verification; eventual shared Gateway exposure follows Deployment Design, which is not configured in this step.

Global ValidationPipe uses whitelist, forbidNonWhitelisted and transform, excluding target/value from validation errors. The basic exception filter returns `{error:{code,message,details}}`: malformed/invalid requests use `VALIDATION_ERROR`, an unimplemented route uses technical `NOT_FOUND`, other non-server HTTP errors use technical `HTTP_ERROR`, and unexpected/server errors use `INTERNAL_SERVER_ERROR` with a generic message and null details. The two generic technical codes apply only to scaffold handling, not replacements for business error mappings in the official five contracts. Domain/Application error mapping will be implemented with the relevant business use cases.

No business DTO or endpoint is added. In particular, later PATCH implementations must enforce their approved nonempty-body constraints explicitly; global whitelisting and optional field decorators alone do not enforce `minProperties: 1`.
