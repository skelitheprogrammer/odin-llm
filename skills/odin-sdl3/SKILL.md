---
name: odin-sdl3
description: vendor:sdl3 package — SDL3 graphics/audio/window. Use when writing SDL3 Odin code.
---
# vendor:sdl3

SDL3 bindings via `import "vendor:sdl3"`. App-style via `Main`/callbacks rather than loop.

## State
- `sdl3.Init(flags, flags...)` init; `Quit()`/`QuitSubSystem`.
- `EnterAppMainCallbacks(argc, argv, appinit, appiter, appevent, appquit)` for app loop (AppResult CONTINUE/SUCCESS/FAILURE).
- Window: `SDL_CreateWindow(title, w, h, flags)` → `^Window`; `WindowFlags{.OPENGL, .RESIZABLE, .HIDDEN, ...}`; `GetWindowDisplay`.
- Events: `PollEvent(&event) -> bool`; raw union `Event :: struct #raw_union`; `Event` per-type access via union.
- Display/render: `GetDisplay*/*`, `SDL_CreateRenderer` (if present), `SDL_SetWindowSize`, `SDL_GetWindowSize`.
- Error handling: `SDL_GetError()`, SDL error on init.

## Notes
- Use SDL3 APIs directly (`SDL_*`) via foreign proc wrappers with `@(default_calling_convention="c", link_prefix="SDL_")` — don't invent custom types.
- No own abstract layer.
- Version via `SDL_GetVersionMajor/Minor`.
