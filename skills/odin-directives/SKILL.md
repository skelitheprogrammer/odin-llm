---
name: odin-directives
description: Odin compile-time directives (#packed, #align, #raw_union, #no_nil, #shared_nil, #min_field_align, #max_field_align, #simple, #all_or_none, #row_major/#column_major, #any_int, #no_alias, #by_ptr, #partial switch, #+vet/#+feature file tags). Use when tuning layout/behavior of structs/unions/matrices or tagging files. Placement is strict — verify before use.
---
# Odin directives

Directives are `#tag` tokens attached to declarations. Placement is strict: struct tags go after `struct`, union tags after `union`, parameter flags go before the parameter name, file tags are `#+...` lines before `package`.

## Struct tags — `struct #tag { ... }`
- `#packed` — removes padding between fields (fields kept in source order).
- `#align(N)` — align the struct to N bytes.
- `#min_field_align(N)` — every field has minimum alignment N (like C `#pragma pack(4)`). `#field_align` is deprecated — use this.
- `#max_field_align(N)` — cap field alignment at N bytes.
- `#raw_union` — all fields share offset 0 (C-union semantics); no tag state. Works on structs, NOT unions.
- `#simple` — struct compares as memcmp (fast equality).
- `#all_or_none` — compound literals must set all or none of the named fields.
- Reverse risk: packing can violate natural alignment; measure before shipping.

## Union tags — `union #tag { ... }`
- `#no_nil` — no `{}` nil state; needs ≥2 variants, first variant is default: `union #no_nil { bool, string }`. Bare (unnamed) fields only.
- `#shared_nil` — assigning nil/zero yields nil; every variant must have a nil value (e.g. enums with `None = 0`).
- `#align(N)` — union alignment.
- `#maybe` — removed; merged into standard union behavior.

## Matrix storage
- `#row_major` / `#column_major` — prefix a matrix type: `M :: #row_major matrix[4, 4]f32`. Plain arrays are rejected ("Expected a matrix type after #row_major").

## Parameter flags — prefix before the parameter name
- `#any_int` — accept any integer type for this parameter: `proc(#any_int x: i32)`.
- `#no_alias` — pointer param assumed non-aliasing (helps optimization).
- `#by_ptr` — pass value-like params by pointer; only non-pointer-like params.
- `#c_vararg` — only with C calling convention.
- `#no_broadcast`, `#no_capture` — placement-only constraints verified; semantics niche, check docs.
- These are NOT struct layout tags — `struct { #any_int x: u32 }` is invalid.

## Field-name prefixes
- `#subtype` — before a field name (`struct { #subtype inner: Inner }`); subtype-polymorphism slot (struct/union-typed fields).
- `using` — namespace-style field prefix.

## Statements
- `#partial switch` — written before the `switch` keyword; enum types only: `#partial switch e { ... }`.
- `#no_bounds_check` — on a proc; skips slice bounds checks.

## File tags — `#+...` lines before `package`
- `#+vet`, `#+feature` (e.g. `#+feature dynamic-literals`, `#+feature global-context`).
- `#+private` / `#+private file` — auto-apply `@(private)` / `@(private="file")` to every declaration in the file.
- `#+ignore`, `#+lazy`, `#+no-instrumentation`, `#+build-project-name`.

Directives are compile-time only; no runtime effect.