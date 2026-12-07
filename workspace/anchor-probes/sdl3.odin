package probes

import "vendor:sdl3"

main :: proc() {
	if sdl3.Init(sdl3.INIT_VIDEO) == false { return }
	defer sdl3.Quit()

	w := sdl3.CreateWindow("probe", 800, 600, sdl3.WindowFlags({ .OPENGL, .RESIZABLE, .HIDDEN }))
	if w == nil { return }
	defer sdl3.DestroyWindow(w)

	ok := sdl3.SetWindowSize(w, 640, 480)
	_ = ok
	cw, ch: i32
	_ = sdl3.GetWindowSize(w, &cw, &ch)

	_ = sdl3.GetError()
	_ = sdl3.GetVersion()

	event: sdl3.Event
	if sdl3.PollEvent(&event) {
		_ = event.type
	}
}