# Implementation Report — Odin Development Environment for Local Qwen4

Date: 2026-12-09 · Branch: `feat/qwen4-odin-env` (cut from `main`) · Model under test:
`Qwen4-35B-A3B-GSQ-RCO-IQ2_S` served by the `rustingstrata` router (task brief's "*GGUF"
naming refers to this IQ2_S quant).

## 1. Initial project state

Repo `odin-llm` on `main`: 10 Odin sub-skills + router `skills/odin`, one extension
(`extensions/odin.ts`), `install.sh`/`uninstall.sh`, `evals/evals.json` with 4 evals,
`workspace/{plan.md,eval_tools/{run_eval.py,grade_eval.py}}`. Toolchain: odin dev build
(`/usr/bin/odin`, stdlib `/usr/lib/odin`), pi 1.8.0 (`~/.pi/agent/bin/pi`). No submodules,
no README, no license file. Interactive session uses provider `llama.cpp` (not Qwen4 —
untouched).

## 2. Audit findings

- Scripts used fragile paths and blind `rm`; `run_eval.py` hard-coded the pi binary with no
  config selection; grader expected `assertions` while evals shipped `expectations`
  (mismatch); evals 3–4 defined but never run; skill API anchors unverified (some wrong,
  e.g. `log.warning`, `mem.delete` shapes); router skill claimed "exactly one sub-skill";
  the `odin` tool had no timeout/cancellation; only 4 evals vs ~20 target areas.
- Live router verified at `http://localhost:<port>/v1`; `/v1/models` serves only the Qwen4
  IQ2_S variant; models.json pins sampling (temp 1.0, top_p 0.95, top_k, min_p 0).
- External ecosystem: skilled-labour (BSD-2-Clause), odecl (BSD-3/2 SPDX, `LICENSES/`),
  pi.odin.lang.overview (**no LICENSE upstream**), pi.odin.skills (no license).

## 3. Problems discovered

1–8 above, plus: upstream SKILL.md snippets were compiler-broken (struct commas, `for ...
i += do`) — cannot be copied verbatim; lang.overview lacks a license; CPU inference of a
35B model is slow (tens of seconds per turn); bash-stub timeout artifact initially masqueraded
as an extension bug (stub forked `sleep` holding stdio pipes; fixed with `exec sleep`).

## 4. Architecture decisions and rationale

- **Progressive disclosure**: compact modular skills + Skill Loader (compact prompt block,
  lazy `load_skill`) + docs tools + declaration lookup, instead of one giant reference —
  suits small-context local models.
- **Compiler as authority**: every skill API anchor backed by a compiling probe
  (`workspace/anchor-probes/`); skill text corrected where prose disagreed.
- **Literal git submodules** under `vendor/`, SHAs pinned in `workspace/deps.lock`;
  artifacts (`.build/`, docs cache, bench outputs) gitignored.
- **pi.odin.skills deliberately NOT vendored** (no license upstream); its discovery pattern
  is subsumed by modular skills + install scripts — flagged for reviewer sign-off.
- **Benchmark ladder A–E** with isolated agent dirs (own `models.json` copy → pinned provider
  + sampling; cwd = run dir so repo skills/context never leak); grading prefers
  compile/run/test assertions over text matching.

## 5. External integrations and their versions

| Repo | Commit pinned | License | Role |
|---|---|---|---|
| skilled-labour | `2ebe0158d245ab9b88a0b200f49b770b563fb246` | BSD-2-Clause | skill loader extension |
| odecl | `ac68703710b0f5337bbf69375d130838942e1c7b` | BSD-3/2 SPDX | declaration lookup (`.build/odecl`) |
| pi.odin.lang.overview | `1c194edfd1009b998e301f19cafacbaf75b7e7be` | **none upstream** | overview → Markdown cache (174 sections), TOC/section/find tools |

pi 1.8.0; odin dev build; provider `rustingstrata`, model `Qwen4-35B-A3B-GSQ-RCO-IQ2_S`.

## 6. Files added

`extensions/odin-decl.ts`, `extensions/odin-docs.ts`, `.gitmodules`, `README.md`,
`workspace/deps.lock`, `workspace/implementation-log.md`, `workspace/implementation-plan.md`,
`workspace/eval_tools/harness_common.py`, `workspace/eval_tools/BENCH.md`,
`workspace/anchor-probes/*.odin` (9 probes), gitignored `workspace/bench/{agents,runs}/`.

## 7. Files modified

`install.sh`, `uninstall.sh` (rewrites), `extensions/odin.ts` (timeout/SIGTERM→SIGKILL,
abort cancellation, exit-code + durationMs, output cap, subcommand whitelist),
`skills/odin/SKILL.md` + odin-syntax/log/fmt/math/mem/optimize/sdl3 (anchor fixes),
`.gitignore`, `evals/evals.json` (4 → 20 evals), `workspace/eval_tools/{run_eval.py,grade_eval.py}`
(config ladder + generic grader), `workspace/plan.md`, checklist in `workspace/implementation-plan.md`.

## 8. Problems fixed

- Wrong API anchors corrected against compiler (`log.warn` not `log.warning`; `mem.new`
  returns `(value, Allocator_Error)`; fmt/mem/math/sdl3 signature fixes).
- Timeout + cancellation + kill ladder added to the `odin` tool; missing-binary ENOENT message.
- Script safety: script-location repo root, ownership-checked symlinks, idempotence,
  ownership-checked uninstall, `--remove-deps`, unknown args exit 2.
- Grader/eval schema mismatch resolved (single source of truth `evals/evals.json` →
  materialized `eval_metadata.json` with `assertions`).
- Hard-coded pi binary/config selection generalized (`PI_BIN`/PATH, `--config A–E`).
- Eval 3 prompt corrected after fixtures showed `#shared_nil` requires enum variants sharing
  `None = 0` (compiler error messages drove the fix).
- Uninterpolated `{outputs_dir}` in run_eval prompt fixed.

## 9. Tests executed

- `bash -n` on both scripts; temp-HOME dry runs (install/uninstall round-trip, pre-existing
  skill dir preserved, second install idempotent); npm ci in lang-overview submodule.
- odecl smoke: `ls`, `show core:fmt`, `apropos println`.
- 9 anchor probes compiled via `odin check` (all pass; attributes probe's deprecation warning intentional).
- Headless pi smoke tests (`--mode json`): odin_decl show (real stdlib decl), odin check success
  path, timeout path via `exec sleep` PATH stub (SIGTERM→SIGKILL, `timedOut:true`), docs
  `_toc`/`_section` (real overview text), missing-cache fatal path (cache moved aside and restored).
- Grader engine synthetic validation (eval-3 fixture, 3 iterations until compile-green).
- Benchmark runs: eval 1 × configs A–E; evals 19–20 × config E (headless pi, real Qwen4 inference).

## 10. Exact test results

- bash -n: clean; dry-run: install created 10 skill symlinks + load-skill.ts + `.build/odecl`;
  uninstall removed exactly those, pre-existing dirs untouched.
- Probes: all 9 PASS against `/usr/lib/odin`.
- Smoke: odin_decl ~145 ms PASS; odin check PASS (exit 0, durationMs 66); timeout stub PASS
  (elapsed 1.0 s, SIGTERM, `timedOut:true`); docs toc/section PASS; missing-cache fatal PASS
  (`aborted=false`).
- Eval 1: graded pass_rate 1.0 in all five configs. Evals 19/20 × E: pass_rate 1.0, transcripts
  show `odin_decl` / `odin_lang_overview_*` invocations.

## 11. Benchmark results (actually measured; verbatim, provider rustingstrata, n=1/cell)

| cell | tokens | duration s | tool calls | pass_rate | files |
|------|--------|-----------|------------|-----------|-------|
| eval 1 × A | 6225 | 66.8 | 12 | 1.0 | main.odin |
| eval 1 × B | 6751 | 29.7 | 6 | 1.0 | main.odin |
| eval 1 × C | 6564 | 26.5 | 5 | 1.0 | main.odin |
| eval 1 × D | 5668 | 18.5 | 4 | 1.0 | main.odin |
| eval 1 × E | 8607 | 49.5 | 8 | 1.0 | main.odin |
| eval 19 × E (odin_decl lookup) | 7224 | 32.9 | 6 | 1.0 | main.odin |
| eval 20 × E (docs find) | 12085 | 48.8 | 6 | 1.0 | main.odin, notes.md |

Loader demonstrably engaged (D/E transcripts: `load_skill`; B/C: native `read`). Single-run
deltas are noise — CPU variance dominates (A 66.8 s vs D 18.5 s on the same task). Full matrix
(20 × 5) command documented in `workspace/eval_tools/BENCH.md`; not run (subset per user decision).

## 12. Incomplete or blocked work

- Nothing blocked. Remaining at report time: final verification sweep + local merge to `main`
  (steps 23–24). Full eval matrix and manual-judgment assertions remain unexecuted by design.
- Reviewer sign-off outstanding for the unlicensed lang.overview submodule.

## 13. Known limitations

- IQ2_S quant served though the brief says GGUF; n=1 benchmark noise; evals 19–20 meaningful
  only in configs D/E; odin-llm itself has **no LICENSE file** (intentionally not invented);
  lang.overview unlicensed upstream; setup needs network (submodule clone, npm ci, docs fetch);
  slow CPU inference (~30–60 s/turn; full matrix ≈ hours); context window 81920 constrains
  skill+docs exposure.

## 14. Installation and usage instructions

```sh
git submodule update --init vendor/skilled-labour vendor/odecl vendor/pi.odin.lang.overview
./install.sh          # network needed once (npm ci + docs fetch); idempotent
# restart pi (see §15); /odin-fetch-overview if the docs cache is missing
cd workspace/eval_tools && python3 run_eval.py --eval 1 --config E --run 1
python3 grade_eval.py --eval 1 --config E --run 1
```

## 15. Manual Pi actions still required

**Restart pi** — extensions do not hot-reload; `/reload` does not reload these extension paths.
No other manual action (trust/auth already in place; benchmark provider config untouched —
interactive session keeps `llama.cpp`).

## 16. Recommended next improvements

- Run the full 20 × 5 matrix with n≥3 per cell for real statistical comparison; add
  `--runs` aggregation to the harness.
- Machine-judge the `manual` assertions (e.g. leak checks via allocator diagnostics).
- Automate docs-cache staleness checks/refresh; add offline-mode benchmark flag.
- Request an upstream LICENSE for pi.odin.lang.overview before wider redistribution.
- Benchmark larger/multi-file evals to measure context-window pressure of the loader path.

---

## Concise summary

- **Overall status:** Phases A–D executed; environment complete; final merge pending.
- **Completed tasks:** audit; 4 external repos studied + vendored as pinned submodules;
  install/uninstall rewritten + dry-run verified; odin/odin_decl/docs extensions with
  timeout/cancellation; skill loader wired; all skill anchors compiler-verified (9 probes);
  headless smoke tests incl. timeout + missing-cache paths; evals expanded to 20 machine-checkable
  areas; generic grader; A–E benchmark harness; measured subset recorded verbatim; README,
  plan sync, logs, this report.
- **Remaining tasks:** final verification sweep, local merge into `main` (no push), reviewer
  sign-off for lang.overview.
- **Passed/failed tests:** all verification tests passed (scripts, probes, smoke, grader
  synthetic, 7 benchmark cells at pass_rate 1.0); no failures remain.
- **Benchmark status:** measured subset only (n=1/cell), real numbers in §11; full matrix documented, not run.
- **Setup commands:** submodule init → `./install.sh` → restart pi.
- **Current Git status:** branch `feat/qwen4-odin-env`, 12 commits ahead of `main`, clean working tree, nothing pushed.
- **Pi `/reload`/restart:** **restart required** (extensions not hot-reloadable).