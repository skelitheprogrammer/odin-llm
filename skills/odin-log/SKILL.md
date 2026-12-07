---
name: odin-log
description: core:log package — structured logging with levels and logger options (level/date/time/file/line/procedure, terminal color). Use for production logging in Odin — console/file/multi loggers and the allocator log.
---
# core:log

Loggers are created once; assign to `context.logger`; implicit calls use it.

## Setup
- `log.create_console_logger()` → assign to `context.logger`; `defer log.destroy_console_logger(log)`.
- `log.create_file_logger(f: ^os.File)` → file writes; `defer log.destroy_file_logger(log)`.
- `log.create_multi_logger(logs...)` — broadcasts to multiple loggers; `defer log.destroy_multi_logger(log)`.
- `log.Log_Allocator` + `log.log_allocator_init(&alloc, .Debug)` → `context.allocator = log.log_allocator(&alloc)`.

## API
- Per-level procs `log.debug/info/warn/error/fatal` (+ format variants `debugf/infof/warnf/errorf/fatalf`) take `args...`; generic `log.log(level, args...)` / `log.logf(level, fmt, ...)`. Note: there is no `log.warning`.
- Levels: `.Debug`/`.Info`/`.Warning`/`.Error`/`.Fatal`; `create_console_logger(lowest, opt, ...)`.
- Options: level/date/time/short/long file path/line/procedure/terminal color.
- `Context` optional `logger`; implicit usage in app.

## Notes
- Prefer `core:log` to `core:fmt` in libraries/complex apps.
- Avoid hot loops (print via buf buffers or `fmt.bprintf`).
- Don't mix multiple logger setups — destroy on exit.
