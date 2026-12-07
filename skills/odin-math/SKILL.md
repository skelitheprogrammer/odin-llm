---
name: odin-math
description: core:math package — arithmetic, geometry, trig, log/exp/frexp, remap/wrap, cumsum/cumsum-inplace/binomial, big-int/Rat via core:math/big, random via core:math/rand. Use for math in Odin.
---
# core:math

Full arithmetic library with `f16`-sized variants (`log_f16`, `exp_f16`, `ldexp_f16`, `frexp_f16`, and `_le`/`_be` endian variants) plus `math_basic` (ln, exp, sin, cos, tan, pow, remap, wrap, angle_diff, smoothstep, sign, to_radians, floor_div, gcd, lcm, sum, prod, cumsum, cumsum_inplace, max, min, ceil, floor, round, trunc, mod, remainder, fmuladd, frexp, binomial, factorial, classify, is_nan, is_inf, is_power_of_two, normalize, atan, asin, acos, asinh, acosh, atanh, sinh, cosh, tanh, ilogb, logb, nextafter, log1p).

## API anchors (verify on pkg.odin-lang.org before shape)
- `sqrt`, `sin`, `cos`, `tan`, `asin`, `atan`, `pow`, `abs`, `floor`, `ceil`, `round`, `max`/`min`, `fmuladd`, `sign`.
- Log/exp: `log(x, base)` takes an explicit base; `ln(x)` natural log; `log2`, `log10`, `log1p`; `exp`, `ldexp`, `frexp`; f16/f32/f64 variants with `_le`/`_be` endian forms.
- Random: `core:math/rand` — `rand.create(u64(seed))` / `rand.create_bytes(seed)` give a deterministic `Default_Random_State`; `rand.default_random_generator()` is context-seeded; `rand.xoshiro256_random_generator()` / `rand.pcg_random_generator(&state)` accept optional explicit state; draw with `rand.float64_uniform(lo, hi)` / `rand.float32_range(lo, hi, gen)`. Crypto-level generators via `core:crypto` (`crypto.random_generator()`).
- Big: `core:math/big` — declare zero-valued `x: big.Int`, set via `big.set(&x, 123)`, operate via `big.add(&z, &x, &y) -> err`, free via `defer big.destroy(&x)`; `big.Rat` for rationals (`rat_set_f64` etc.).
- Arithmetic on `f16` via conversion: `math.log_f16(f16(3), f16(2))`, `math.exp_f16`, `math.frexp_f16`; `frexp` returns `(mantissa, exponent)` — handle both results.
