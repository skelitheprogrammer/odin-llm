---
name: odin-syntax
description: Odin syntax essentials — declarations, types, literals, control flow, structs/procs/methods, auto semicolons, packages. Use whenever writing, debugging, reviewing, or converting code in Odin; essential before writing any Odin code.
---
# Odin syntax

Odin is a statically-typed, data-oriented language (compiled; not interpreted). The package identity is fixed at the top of each file (`package name`); `odin run .`/`odin check .`/`odin build .` operate on a directory.

## Lexical rules
- Auto semicolons: a newline acts as `;` after identifiers, literals, `)`, `]`, `}`, `^`, `---`, `break`/`continue`/`fallthrough`/`return`/`or_return`/`or_break`/`or_continue`. Braces `}` auto-insert the newline.
- Literals: integers `123`, `1_000_000`, `0b101`, `0xF`, `2i` (imaginary), `1.5`, floats like `1.0e9`. Quoted strings `"..."` and backtick raw strings (`C:\Windows\x`). Characters `'A'`.
- Constants are *untyped* (`X :: "what"`), implicitly convert to the destination type. Constants are evaluated at compile time (`Z :: Y + 7`). `Y : int : 123` typed constant.
- `//` and nested `/* */` comments.
- NOT octal by leading zero (unlike C).

## Declarations and assignment
- `y: int` — typed variable, zero-initialized. `x := expr` — inferred type. `a, b := 1, "hello"`.
- Assignments: `x = value` assigns to an existing variable; `:=` is `:` + `=`.
- Constants: `X :: value`; `Y : int : 123`.
- `@(static)` local variables keep their value between calls — see `odin-attributes`.
- `let`-like initial declarations: `if x := 123; y < 0 { ... }`.

## Control flow (single loop statement)
- `for i := 0; i < 10; i += 1 { ... }`; parens omitted, brace required; initial/post optional; `for i < 10` == while; infinite `for { ... }`.
- Range loop: `for j in 0..<10`, `0..=9`.
- Iterate over string/array/slice/dynamic array/map/pointer via `for value in container` (copies; cannot write to; use index-based iteration for mutation).
- `if/else` (no assignment outside the branch); `else if`; brace required.
- `switch`: default case is a bare `case:`; no fallthrough except `fallthrough` keyword; `#partial switch` (enum types only, written before the `switch` keyword) lets cases be omitted; ranges `0..<10` and enum-like values; `switch {}` is `switch true`.
- `defer` statements run at scope end, reverse order; can defer a block.
- `when` is compile-time branching (constant conditions only; no scope created).
- Branch statements: `or_return`, `or_break`, `or_continue` with `! ok { ... }`.

## Structs, procs, methods
- Structs declare by `name :: struct { ... }` (not keywords). There is **no receiver-method syntax** in this Odin build: methods are ordinary procs with the receiver first (`length :: proc(p: Point) -> f32`), or a proc stored as a struct field for dispatch (`f: proc(p: ^T) -> int`).
- Hot code: `proc "contextless" ()` drops context args (no allocator/logger); `@(init)` runs at init; `@force_inline` forces eager inlining.
- `_` placeholders absorb unwanted results (`_ = proc()`).

## Containers
- `[n]T` static arrays; `[]T` / dynamic arrays (`[dynamic]T`) with `make`, `delete`, `len`, `cap`; `map[K]V` with `len`/`cap`/`reserve`/`clear`/`shrink`; `[dynamic]T` needs `delete`. Maps are dynamic (need `delete`).
- `#row_major`/`#column_major` on matrices.
- Pointers/multipointers: cast to `uintptr` for address; slices carry length. Slices require pointers + length.
- `unsafe`-regions: raw pointers and `core:mem`.

## Imports and packages
- `import "pkg"` at top; packages are directories; imports of sibling packages in the same dir are in-package.
- Testing → `odin-testing`; math → `odin-math`; layout tuning → `odin-directives`; attributes/foreign → `odin-attributes`.

## Writing code
- Use `core:fmt` for prints; `core:log` for production logging; guard with `os.exit`.
- `odin check .` to type-check; `odin test .` for @(test) procs; `odin run .`.
