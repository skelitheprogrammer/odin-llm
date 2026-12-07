---
name: odin-mem
description: core:mem package — explicit allocations, buffers, arena. Use for raw memory allocation in Odin.
---
# core:mem

## Naming conventions
- Slice-allocator style: `alloc_bytes` / `resize_bytes` / `free_bytes`.
- Pointer style: `alloc`/`resize`/`free` for pointers; `new`/`make` for single/group (default `context.allocator`).
- `arena`: batch allocator; `arena_init`, `arena_free_all`, `begin_arena_temp_memory`/`end_arena_temp_memory`.
- Zero default; `_non_zeroed` modes avoid zero-init.

## API
- Raw `mem.alloc_bytes(size, alignment, allocator)` to avoid length bookkeeping; `alloc_bytes` for slices, `free_bytes` for slices.
- `mem.DEFAULT_ALIGNMENT`.
- Slice ops via dynamic arrays: `make`/`delete`/`len`/`cap`/`reserve`/`shrink`. Prefer dynamic arrays over manual allocation when ergonomics matter.
- `arena`: allocate short-lived batch; `defer` NOT required (reset via arena_free_all).
- `mem.new(T)` returns `(value, Allocator_Error)` — handle both; pair with `mem.free(ptr)`.
- Allocators are runtime context; `context.allocator` for default; overrides propagate.
