package probes

import "core:math"
import "core:math/rand"
import "core:math/big"

main :: proc() {
	_ = math.sqrt(4.0)
	_ = math.pow(2.0, 3.0)
	_ = math.log(8.0, 2.0)
	_ = math.ln(2.718)
	_ = math.log2(8.0)
	_ = math.log10(100.0)
	_ = math.log1p(1.0)
	_ = math.exp(1.0)
	_ = math.ldexp(1.5, 3)
	_ = math.fmuladd(1.0, 2.0, 3.0)
	_ = math.sign(-3)
	_ = math.max(1, 2)
	_ = math.min(1, 2)

	m, _ := math.frexp(8.0)
	_ = m

	_ = math.log_f16(f16(3), f16(2))
	_ = math.exp_f16(f16(1))
	_ = math.ldexp_f16(f16(1.5), 2)
	mf, _ := math.frexp_f16(f16(8))
	_ = mf
	_ = math.log_f64(8.0, 2.0)

	g := rand.default_random_generator()
	_ = g
	_ = rand.float64_uniform(0.0, 2.0)

	st := rand.create(u64(42))
	_ = st

	xg := rand.xoshiro256_random_generator()
	_ = rand.float32_range(0.0, 1.0, xg)

	ps: rand.PCG_Random_State = { state = 1, inc = 2 }
	g2 := rand.pcg_random_generator(&ps)
	_ = rand.float64_range(0.0, 1.0, g2)

	x: big.Int
	defer big.destroy(&x)
	y: big.Int
	defer big.destroy(&y)
	z: big.Int
	defer big.destroy(&z)
	err := big.set(&x, 123)
	if err == nil { err = big.set(&y, 456) }
	if err == nil { err = big.add(&z, &x, &y) }
	_ = err
}