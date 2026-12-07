package probes

// odin-attributes anchors
@(init) startup :: proc "contextless" () { _ = 1 }

@(deprecated = "use new_thing instead")
old_thing :: proc() { _ = 2 }

@(require_results) must_ok :: proc() -> i32 { return 3 }

@(rodata) table := [4]u8{1, 2, 3, 4}

counter :: proc() {
	@(static) calls: int = 0
	calls += 1
	_ = calls
	@(thread_local) local: int = 0
	_ = local
}

@(export) forced :: proc() { _ = 4 }
@(private) hidden :: proc() { _ = 5 }

foreign import sdl { "system:SDL3" }

@(default_calling_convention = "c", link_prefix = "SDL_")
foreign sdl {
	@(require_results)
	GetVersionMajor :: proc() -> i32 ---
}

main :: proc() {
	old_thing()
	_ = must_ok()
	_ = table
	counter()
	_ = GetVersionMajor()
}