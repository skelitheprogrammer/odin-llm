---
name: odin-testing
description: Writing and running Odin tests with core:testing. Use when creating or debugging an Odin test suite.
---
# core:testing

## Run
- `odin test .` or `odin test <dir>`; subset filters and `TEST_NAMES`/THREAD/JSON report env flags.
- Tests are regular packages; multi-threaded default; runner logs memory leaks/bad frees (`Expect_*`).
- `TEST_THREADS`/`TRACKING_MEMORY`/`FAIL_ON_BAD_MEMORY` configurable.

## Author
- Test proc must have `@(test)` attribute + exactly one `^testing.T` argument (usually `t`).
- Assertions: `testing.expect(t, ok, ...)` boolean check; `expect_value(t, ...)` comparable values; `expect_leaks(t, client_test, verifier)`.
- `testing.expect_assert(...)` for expect-assert patterns; `expect_assert_message`; `expect_assert_from`.
- `expect_signal(t, sig)`.
- `t.seed` — seed deterministic random generators in tests.
- Do NOT call `testing.expect` inside hot perf code; this is testing only.
