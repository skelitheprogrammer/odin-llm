package probes

import "core:testing"
import "core:math"

main :: proc() {}

@(test)
test_sqrt :: proc(t: ^testing.T) {
	testing.expect(t, math.sqrt(4.0) == 2.0, "sqrt(4) should be 2")
	testing.expect_value(t, math.sqrt(9.0), 3.0)
}

@(test)
test_seed :: proc(t: ^testing.T) {
	_ = t.seed
	testing.expect(t, true)
}