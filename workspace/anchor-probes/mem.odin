package probes

import "core:mem"

main :: proc() {
	b, err := mem.alloc_bytes(128)
	if err == nil {
		defer mem.free_bytes(b)
		b2, err2 := mem.resize_bytes(b, 256)
		if err2 == nil { defer mem.free_bytes(b2) }
	}

	arena: mem.Arena
	mem.arena_init(&arena, nil)
	defer mem.arena_free_all(&arena)
	ab, aerr := mem.arena_alloc_bytes(&arena, 64)
	if aerr == nil { _ = ab }

	tmp := mem.begin_arena_temp_memory(&arena)
	defer mem.end_arena_temp_memory(tmp)

	p, perr := mem.new(u64)
	if perr == nil { defer mem.free(p) }

	_ = mem.DEFAULT_ALIGNMENT
}