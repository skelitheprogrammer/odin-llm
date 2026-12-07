# Eval results (round 2)

- eval-1 primes program: ran `odin check` + `odin run`; printed exactly 2,3,5,7,11,13,17,19,23,29. Pass.
- eval-2 @(test) test: `odin test` passed (1 test). Pass.
- install.sh symlinks 11 skills into ~/.pi/agent/skills and uninstall.sh removes them; verified 11 entries installed.

Skill claims not verified (documented as anchors, not checked): core:math `log_f64` etc. via pkg docs; core:mem API shapes; core:fmt verbs; math `binomial` via smoke check (PASS). core:fmt print routines verified by compile.
