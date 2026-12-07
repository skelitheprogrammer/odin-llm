#+vet
package probes

// odin-directives anchors

Tight :: struct #packed { a: u8, b: u32 }
Aligned8 :: struct #align(8) { v: u64 }
MinAlign :: struct #min_field_align(4) { a: u32, b: u32 }
MaxAlign :: struct #max_field_align(4) { a: u64 }
Shared :: struct #raw_union { i: u32, f: f32 }
Cmp :: struct #simple { a: u8, b: u16 }
AllOrNone :: struct #all_or_none { x: i32, y: i32 }

Mode :: union #no_nil { bool, string }
State :: enum { None = 0, On, Off }
NilMode :: union #shared_nil { Color, State }
Color :: enum { None = 0, Red, Green }

M :: #row_major matrix[4, 4]f32

take_any :: proc(#any_int x: i32) { _ = x }

E :: enum { A, B, C }
pick :: proc(e: E) -> int {
	#partial switch e {
	case .A: return 1
	case .B: return 2
	}
	return 0
}

main :: proc() {
	_ = Tight{}
	_ = Aligned8{}
	_ = MinAlign{}
	_ = MaxAlign{}
	_ = Shared{i = 1}
	_ = Cmp{}
	_ = AllOrNone{}
	_ = Mode
	_ = NilMode
	_ = M
	take_any(5)
	_ = pick(.A)
}