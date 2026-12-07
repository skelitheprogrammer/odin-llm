---
name: odin-math
description: core:math package — arithmetic, geometry, trig, log/exp/frexp, remap/wrap, cumsum/cumsum-inplace/binomial, big-int/Rat via core:math/big, random via core:math/rand. Use for math in Odin.
---
# core:math

Full arithmetic library with `f16`-sized variants (`log_f16`, `exp_f16`, `ldexp_f16`, `frexp_f16`, and `_le`/`_be` endian variants) plus `math_basic` (ln, exp, sin, cos, tan, pow, remap, wrap, angle_diff, smoothstep, sign, to_radians, floor_div, gcd, lcm, sum, prod, cumsum, cumsum_inplace, max, min, ceil, floor, round, trunc, mod, remainder, fmuladd, frexp, binomial, factorial, classify, is_nan, is_inf, is_power_of_two, normalize, atan, asin, acos, asinh, acosh, atanh, sinh, cosh, tanh, ilogb, logb, nextafter, log1p).

## API anchors (verify on pkg.odin-lang.org before shape)
- `sqrt`, `sin`, `cos`, `tan`, `asin`, `atan`, `pow`, `abs`, `floor`, `ceil`, `round`, `max`/`min`, `fmuladd`, `sign`.
- Log/exp: `log(x, base)` takes an explicit base; `ln(x)` natural log; `log2`, `log10`, `log1p`; `exp`, `ldexp`, `frexp`; f16/f32/f64 variants with `_le`/`_be` endian forms.
- Random: `core:math/rand` — `rand.default_random_generator()` lazily initialized; `rand.create(seed)` for deterministic seeds (u64 or bytes); crypto-level generators via `core:crypto` (`crypto.random_generator()`).
- Big: `core:math/big` — `big.Int`/`Rat` (rational), combinatorics (binomial/choose/factorial), primes, radix; `big.add`/`sub`/… handle sign.
- Arithmatic on `f16`/`f64`/ints; no Java `pow(base,exp)` ergonomics; `binomial` is int-only.
