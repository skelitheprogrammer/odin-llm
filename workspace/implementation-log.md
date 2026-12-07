
## Step 13 — skill anchor verification (compiler-backed)

Method: every skill API anchor was reproduced as a compiling probe under
`workspace/anchor-probes/` (throwaway origin `/tmp/odin-anchors`, now preserved
in-repo for evidence) and checked with `odin check -file`. Compiler output is
the authority; prose was corrected wherever it disagreed.

Probe results (odin `dev-2026-"10:84bc3fc2"`, all 9 files `odin check` clean;
attributes emits only the intended deprecation warning):

| Probe | Anchors verified |
|---|---|
| syntax.odin | declarations, untyped constants (`Z :: X + 7`), typed constant, `if x := …`, range loops `0..<10`/`0..=9`, dynamic array make/append/delete, `#partial switch`, switch ranges, `when`, defer block, receiver-style procs, struct proc field |
| directives.odin | `#+vet` before package, `#packed`, `#align(8)`, `#min/max_field_align`, `#raw_union` (on struct), `#simple`, `#all_or_none`, `#no_nil {bool,string}`, `#shared_nil` (nil-valued variants), `#row_major matrix[4,4]f32`, `#any_int` param flag |
| attributes.odin | `@(init)` contextless, `@(deprecated=…)` (warns at use site), `@(require_results)`, `@(rodata)`, `@(static)`, `@(thread_local)`, `@(export)`, `@(private)`, foreign import+lib with `@(default_calling_convention=…)`, `@(link_prefix)` |
| fmt.odin | full verb matrix, aprintf/bprintf/caprintf/sbprintf/wprintf/fprintf/fprintfln, delete_string/delete_cstring freeing |
| log.odin | console/file/multi loggers + destroy, `log_allocator_init`, `.Warning` level member correct, os.create/os.close/os.remove |
| math.odin | log/ln/log2/log10/log1p/exp/ldexp/fmuladd/sign/max/min, frexp two-result, f16 family via `f16(x)` conversion, rand.create/default/xoshiro256/pcg generators + float64_uniform/float32_range, big Int zero-init + set/add/destroy |
| mem.odin | alloc_bytes/resize_bytes/free_bytes, arena_init/arena_alloc_bytes/arena_free_all, arena temp begin/end, mem.new |
| testing.odin | `@(test)` + expect family + `t.seed` |
| sdl3.odin | prefix-less vendor API: Init(INIT_VIDEO), CreateWindow, DestroyWindow, SetWindowSize/GetWindowSize (i32), GetError, GetVersion, PollEvent, Event raw_union, WindowFlags({.OPENGL,…}) |

Skill corrections applied after verification:
- `skills/odin/SKILL.md`: router no longer forces exactly one sub-skill; composite tasks may consult two.
- `skills/odin-syntax`: removed invalid receiver-method syntax claim (`proc(s: T, ...)` methods) — this build has no receiver methods; documented receiver-first procs and struct proc fields instead; added `append(&da, v)`.
- `skills/odin-log`: fixed `log.warning` → `log.warn` (+ `debugf/infof/…` variants, generic `log.log/logf`).
- `skills/odin-fmt`: aprintf freed via `mem.delete_string`, caprintf via `mem.delete_cstring`; `io.Writer` is the Stream struct — `^os.File` uses `fprintf/fprintfln`.
- `skills/odin-math`: rand generator/state usage, frexp tuple, big zero-init+set/add/destroy pattern, f16 conversion; fixed "Arithmatic" typo.
- `skills/odin-mem`: `mem.new(T)` returns `(value, Allocator_Error)`.
- `skills/odin-optimize`: `@force_inline` (was miswritten `#force_inline` / "intrinsics builtins (must)").
- `skills/odin-sdl3`: rewrote State/Notes — bindings are prefix-less (`Init`, `CreateWindow`, `GetError`; no `SDL_*`, no `GetVersionMajor/Minor`, no `GetWindowDisplay`); distinct bit_set flag usage; added renderer/texture + display APIs.
- `skills/odin-directives`, `skills/odin-attributes`, `skills/odin-testing`: verified as written, no changes.

## Step 14 — headless extension smoke tests (pi 1.8.0, `--mode json --no-session -ne -ns`)

Model pinned `rustingstrata/Qwen4-35B-A3B-GSQ-RCO-IQ2_S`, `--thinking off`. Raw event
streams preserved under gitignored `workspace/bench/runs/`.

| Test | Result |
|---|---|
| `odin_decl` show core:fmt/println | PASS — real stdlib decl returned (`/usr/lib/odin/core/fmt/fmt_js.odin:71:1`), exitCode 0, 145 ms |
| `odin` check -file workspace/anchor-probes/mem.odin | PASS — "Status: Success", exit 0, elapsed 0.2 s, durationMs 166 |
| `odin` timeout path (PATH-shadowed stub `exec sleep 60`, timeoutSec=1) | PASS — "Timed out after 1s (process terminated)", elapsed 1.0 s, durationMs 1005, signal SIGTERM, timedOut true |
| `odin_lang_overview_toc` + `_section(1)` | PASS — TOC ids resolve; section 1 = Introduction with real overview text |
| `odin_lang_overview_toc` with cache absent (cache moved aside) | PASS — human-fixable stop message pointing to `/odin-fetch-overview`/install.sh; cache restored afterwards |

Notes:
- The first timeout attempt exposed a shell artifact (bash stub forking `sleep` kept stdio
  pipes open, delaying `close` to 60 s) — not an extension bug; fixed by using `exec sleep`
  in the stub. Real `odin` invocations terminate cleanly.
- Skill probes all compile clean (step 13 evidence).

## Steps 15–18 — eval expansion, benchmark harness, measured subset

Step 15: `evals/evals.json` expanded from 4 to 20 evals (areas: fmt, testing,
directives, sdl3, attributes, log, math ×3, mem ×2, syntax, strings, os, errors,
odecl-integration, docs-integration). Each eval carries machine-checkable
`assertions` (compile/run/test/source_contains/source_regex/not_source_contains/
stderr_contains/transcript_contains/exists_output/manual). `grade_eval.py` is now a
generic engine (cached odin invocations; `--eval N` resolves dirs via
`harness_common.py`). Eval 3 prompt corrected after fixtures revealed #shared_nil
requires enum variants sharing `None = 0` (compiler-verified form).

Step 16: `run_eval.py` generalized — `--config A|B|C|D|E` ladder:
A bare compiler tool / B original skills (snapshot of `main`, verified to contain
old `log.warning` text) / C improved skills native / D + skilled-labour loader /
E + odin_decl + docs tools. Isolated agent dirs under `workspace/bench/agents/<cfg>`
carry a copy of `~/.pi/agent/models.json` (provider + pinned Qwen4 sampling);
cwd = run dir so repo skills/context never leak. pi binary discovered via
PI_BIN/PATH/home fallback.

Step 17: eval 1 × configs A–E smoke-ran end-to-end; all 5 passed grading (1.0).
Loader demonstrably engaged: D and E transcripts show `load_skill` calls while
B/C show native `read` of skill files. One harness bug fixed (uninterpolated
`{outputs_dir}` on the check-verification line).

Step 18 — measured results (verbatim, provider rustingstrata, model
Qwen4-35B-A3B-GSQ-RCO-IQ2_S, thinking off, single run per cell, n=1):

| cell | tokens | duration s | tool calls | pass_rate | files |
|------|--------|-----------|------------|-----------|-------|
| eval 1 × A | 6225 | 66.8 | 12 | 1.0 | main.odin |
| eval 1 × B | 6751 | 29.7 | 6 | 1.0 | main.odin |
| eval 1 × C | 6564 | 26.5 | 5 | 1.0 | main.odin |
| eval 1 × D | 5668 | 18.5 | 4 | 1.0 | main.odin |
| eval 1 × E | 8607 | 49.5 | 8 | 1.0 | main.odin |
| eval 19 × E (odin_decl lookup) | 7224 | 32.9 | 6 | 1.0 | main.odin |
| eval 20 × E (docs find) | 12085 | 48.8 | 6 | 1.0 | main.odin, notes.md |

Tool composition observed: D/E used `load_skill` (compact loader path); B/C read
skill files directly (native path); eval 19 transcript shows `odin_decl show`;
eval 20 transcript shows `odin_lang_overview_*` then wrote notes.md.

Caveats: n=1 per cell — CPU inference variance dominates (A took 66.8 s vs D
18.5 s on the same task); single-run deltas (e.g., E > D tokens) are noise, not
evidence. Raw JSONL streams, transcripts, timing.json and grading.json preserved
under gitignored workspace/bench/runs/.

## Steps 19–21 — bench docs, README, plan sync

Step 19: `workspace/eval_tools/BENCH.md` — single-cell command, full-matrix loop
(20 × 5 configs), budget estimate, caveats: IQ2_S quant vs brief's GGUF naming,
n=1 noise, evals 19–20 only meaningful in configs D/E, never fabricate numbers.

Step 20: `README.md` created — components table, setup, model pinning, eval usage,
dependency attribution table (skilled-labour BSD-2-Clause, odecl BSD-3/2 SPDX,
lang-overview NO upstream LICENSE — flagged), pi.odin.skills intentionally not
vendored. No license invented for odin-llm itself.

Step 21: `workspace/plan.md` synced — resolved "Open" items (anchors verified,
evals rebuilt), added Phase A–D buildout section dated 2026-12-09.
