# Tests

Run `npm test` or select `test:unit`, `test:integration`, `test:e2e`.

- Unit: configuration/TLS, preview calculations, immutable invoices, checkout sequencing/replay/conflicts/partial failures, waiting for commit before downstream calls, real RS256 token verification/current-account authorization, invoice reads, calendar/day boundaries and exact revenue overflow checks.
- Integration: global validation/error handling and real Billing controllers/guards using isolated test-only ports. Verifies 201/200 checkout, authentication/role/status rejection, spoofed staffId rejection, committed-payment error details, MANAGER invoice/revenue reads, query validation and HTTP 500 REVENUE_OVERFLOW.
- E2E: full composition root, public health/Swagger and protected anonymous preview without a database.

`npm run test:db` runs the separate database Jest project against real PostgreSQL 16. Set `BILLING_TEST_DATABASE_URL` in the shell to an isolated loopback PostgreSQL database named `billing_test`, with no query options. It deliberately ignores `.env` and never falls back to `DATABASE_URL`. Plaintext connections are allowed only inside this local test harness; production configuration always verifies TLS.

DB tests create a random `billing_test_<uuid>` schema, apply the actual migration, and remove that schema after finishing. The test role needs permission to create schemas in the isolated test database. Tests cover migration up/down/idempotence, indexes/CHECK/NOT NULL/UNIQUE constraints, Domain/ORM round-trip, simultaneous duplicate inserts, snapshot-consistent pagination, timezone boundaries, exact SQL SUM beyond BIGINT range, pre-commit rollback, ambiguous commit/replay and real repository DI. Test rows are temporary and never seed the runtime database. A local PostgreSQL installation or a temporary Docker instance can supply the test database.

`test/support` contains isolated test ports, ephemeral signing-key helpers and the guarded local DB harness. None are imported into production source. DB-free tests do not validate persistence; the database project verifies it on PostgreSQL. Real cross-service HTTP integration and a deployed Neon connection remain outside these tests.
