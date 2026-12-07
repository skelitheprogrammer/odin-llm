---
name: odin-optimize
description: Odin data-oriented optimization — static arrays/arena batch allocation, avoid allocs in hot paths, buffers, no per-call logs, defers avoided, static allocations for hot loops. Use when writing performance-critical Odin code or reviewing.
---
# Optimizing Odin

Odin's model is data-oriented: structs + arrays, no inheritance. Optimizing = choosing layout and allocator carefully.

## Layout
- Static `[n]T` arrays beat slices in hot loops (no length bookkeeping).
- `unsafe` raw buffers / Arena allocator for short-lived batches (`core:mem`); `arena_free_all` at frame end.
- Keep mutable content out of hot paths; reserve capacity up-front (`reserve`) and shrink when done.
- Avoid map iteration in hot paths; sort/dedup explicitly.
- Structs kept source-order with `#packed` for tight layout; avoid false sharing on multicore (pad/#align).
- Use `f16le`/`f16be`-style types only when needing native alignment.

## Allocation
- Don't alloc per-call: reuse `fmt.bprintf` buffers, `strings.Builder`, arena chunks.
- `mem.alloc_bytes`/allocator `_non_zeroed` modes avoid zero-init cost when the buffer is overwritten.
- Reuse buffers by callers rather than passing allocator states.
- Avoid `defer` in hot loops: cleanup deterministically (not defer) — Odin `defer` costs and may break determinism.
- Use `contextless` procs when calling from hot code bypass context allocation.
- Avoid `core:log` in hot paths: print a no-op or buffered line.

## Speed/per-object
- `@force_inline` for tiny hot procs — verified present in stdlib (`#force_inline` annotations throughout `core`).
- Arena for many short-lived allocations; init code outside the loop.
- Keep scalars/pointers tight; avoid `_` allocator distinctions.
- Test with `odin check`/profile; benchmark explicitly.
