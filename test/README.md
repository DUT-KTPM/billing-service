# Tests

Run `npm test` or select `test:unit`, `test:integration`, `test:e2e`.

- Unit: configuration/TLS, preview calculations, immutable invoices, checkout sequencing/replay/conflicts/partial failures, waiting for commit before downstream calls, real RS256 token verification/current-account authorization, invoice reads, calendar/day boundaries and exact revenue overflow checks.
- Integration: global validation/error handling and real Billing controllers/guards using isolated test-only ports. Verifies 201/200 checkout, authentication/role/status rejection, spoofed staffId rejection, committed-payment error details, MANAGER invoice/revenue reads, query validation and HTTP 500 REVENUE_OVERFLOW.
- E2E: full composition root, public health/Swagger and protected anonymous preview without a database.

`test/support` contains isolated fake repositories/gateways and ephemeral signing-key helpers. None are imported into production source. These tests do not validate real database uniqueness, real concurrency or cross-service HTTP integration. Future DB tests require a separately authorized isolated owned database.
