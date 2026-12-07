---
name: odin-attributes
description: Odin declaration attributes (@(test), @(cold), @(deprecated=...), @(private), @(require_results), @(export), @(init), @(rodata), @(static), foreign-block attrs). Use when annotating declarations — private/export visibility, deprecated warnings, required results, init, read-only data, foreign linkage.
---
# Odin attributes

Attributes modify compile behavior/visibility. Written before the declaration as `@(name)` or `@(name=value)`; one `@(...)` may hold several, e.g. `@(private="file", rodata)`. Prefer explicit `@(private)`/`@(export)` over `_`-prefix naming.

## Core ones
- `@(test)` — proc marked for `odin test`; takes exactly one `^testing.T` argument.
- `@(private)` — hide a top-level declaration from the package; `@(private="file")` keeps it file-local. `#+private` / `#+private file` auto-applies to everything in the file.
- `@(export)` / `@(export=true)` — force export (default: everything exported except `_`-prefixed).
- `@(deprecated="message")` — compiler warns on every use, printing the message.
- `@(require_results)` — results must be handled at every call site: `foo()` won't compile, `_ = foo()` is OK. Applies to procs and foreign blocks.
- `@(cold)` — cold-path hint for layout.
- `@(init)` — runs before `main`; the proc MUST be `proc "contextless" ()`:
  ```odin
  @(init) startup :: proc "contextless" () { ... }
  ```
- `@(rodata)` — data lives in the read-only section; only on `:=` variable declarations: `@(rodata) table := [4]u8{...}`.
- `@(static)` — local variables inside procs keep their value between calls. NOT valid on top-level procs.
- `@(thread_local)` — local variable keeping per-thread value between calls.
- Do NOT use on ordinary declarations: `@(count_init)`, `@(require=true)` — the compiler rejects them ("Unknown attribute element name" / "Expected no parameter for 'require'"). Use `@(require_results)` instead.

## Foreign blocks
`foreign lib { ... }` requires a prior `foreign import lib { path }` declaring that library name:
```odin
foreign import lib { "system:SDL3" }

@(default_calling_convention="c", link_prefix="SDL_")
foreign lib {
    @(require_results)
    Foo :: proc() -> i32 ---
}
```
- `@(default_calling_convention=<string>)`, `@(link_prefix=<string>)`, `@(link_suffix=<string>)` — foreign blocks and declarations inside them.
- `@(priority_index=<int>)`, `@(extra_linker_flags=<string>)`, `@(ignore_duplicates)` — only on `foreign import` declarations (linker ordering/flags/duplicate handling).

## Test procs
`@(test)` procs take exactly one `^testing.T` argument (usually named `t`); run with `odin test .`.