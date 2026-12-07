package probes

import "core:math"

// odin-syntax anchors
main :: proc() {
	y: int
	x := 42
	a, b := 1, "hello"
	X :: 10
	Z :: X + 7
	Y : int : 123

	for i := 0; i < 10; i += 1 { _ = i }
	for j in 0..<10 { _ = j }
	for k in 0..=9 { _ = k }
	for { break }

	arr := make([dynamic]int)
	defer delete(arr)
	append(&arr, 3)
	m := make(map[string]int)
	defer delete(m)
	m["a"] = 1
	_ = len(m)

	if x := 123; x > 0 { _ = x }
	else if x < 0 { _ = x } else { _ = x }

	e := Color.Red
	#partial switch e {
	case .Red: _ = 1
	case .Green: _ = 2
	}
	switch 5 {
	case 1..<10: _ = "range"
	case: _ = "default"
	}

	when ODIN_DEBUG { _ = 1 } else { _ = 2 }

	defer { _ = "block defer" }
}

Color :: enum { Red, Green }

Point :: struct { x, y: f32 }
length :: proc(p: Point) -> f32 { return math.sqrt(p.x*p.x + p.y*p.y) }
Point2 :: struct {
	x, y: f32,
	dist: proc(p: ^Point2) -> f32,
}