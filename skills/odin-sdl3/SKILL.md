---
name: odin-sdl3
description: vendor:sdl3 package — SDL3 graphics/audio/window. Use when writing SDL3 Odin code.
---
# vendor:sdl3

SDL3 bindings via `import "vendor:sdl3"`. App-style via `Main`/callbacks rather than loop.

## State
- Init: `sdl3.Init(sdl3.INIT_VIDEO)` or `sdl3.Init(InitFlags({ .VIDEO }))` → `bool`; `Quit()` / `QuitSubSystem(flags)`.
- App loop: `sdl3.EnterAppMainCallbacks(argc, argv, appinit, appiter, appevent, appquit)` → `c.int`; callbacks return `AppResult` (`CONTINUE`/`SUCCESS`/`FAILURE`).
- Window: `sdl3.CreateWindow(title, w, h, sdl3.WindowFlags({ .OPENGL, .RESIZABLE }))` → `^Window`; `DestroyWindow(window)`; `SetWindowSize(w, x, y)` / `GetWindowSize(w, &x, &y)` with i32 out params (`cw, ch: i32`).
- Events: `Event :: struct #raw_union { ... }`; poll with `sdl3.PollEvent(&event) -> bool`.
- Display/render: `GetDisplays`, `GetDisplayName(id)`, `GetDisplayBounds(id, &rect)`, `GetWindowDisplayScale(w)`; `CreateRenderer(window, "") -> ^Renderer`; `CreateTexture(renderer, format, access, w, h)`.
- Errors: `sdl3.GetError() -> cstring`; check bool returns on init/window calls.

## Notes
- Vendor bindings are **prefix-less** — call `Init`, `CreateWindow`, `GetError`, never `SDL_*`. Flag/bit-set types are distinct: use `INIT_*` constants or `.MEMBER` inside braces, not qualified member names (`sdl3.OPENGL` does not resolve).
- Version: `sdl3.GetVersion()` (packed int) — there is no `GetVersionMajor/Minor` in this binding.
- Write your own `foreign import lib`/`foreign lib` blocks only for symbols the vendor package lacks, with `@(default_calling_convention=...)`, `@(link_prefix=...)`.
