# odin-llm Improvement Plan — Local Qwen4-optimized Odin Dev Environment

## Context

**Goal:** Transform `odin-llm` into a reliable, tested Odin development environment optimized for the
local Qwen4 coding model, integrate external tooling, expand evaluation coverage, and benchmark
across 5 configurations (harness + representative measured subset).

**Environment (audited 2026-08-24):**
- Repo `odin-llm`, branch `main`, clean except session notes in `workspace/plan.md`.
- 11 skills (`odin` router + 10 sub-skills), `extensions/odin.ts`, `install.sh`/`uninstall.sh`
  (symlink into `~/.pi/agent/{skills,extensions}`), `evals/evals.json` (4 evals),
  `workspace/eval_tools/{run_eval,grade_eval}.py`.
- Odin `dev-2026-"10:84bc3fc2"` (`/usr/bin/odin`), stdlib sources at `/usr/lib/odin` — ground
  truth for verifying every API claim in the skills. pi 1.8.0, node 22, python 3.14.
- **Local inference (user-corrected):** provider **`rustingstrata`** ("RustingStrata (Local)") at
  `http://127.0.0.1:9931/v1`, model **`Qwen4-35B-A3B-GSQ-RCO-IQ2_S`** — i.e. the IQ2_S quantization
  of Qwen4-35B-A3B (the task's "Qwen4-35BA3B-GSQ-RCO-GGUF" family), contextWindow 81920,
  maxTokens 8192, sampling: temperature 1.0, top_p 0.95, top_k 20. Server is live and lists the
  model. (Current interactive session runs `llama.cpp/lslm`; benchmarks must explicitly select
  `rustingstrata/Qwen4-35B-A3B-GSQ-RCO-IQ2_S`.)
- Pi capabilities confirmed for benchmark isolation: `--agent-dir`/`PI_CODING_AGENT_DIR`,
  `--model`/`--provider`, `-e/--extension`, `-ne/--no-extensions`, `-ns/--no-skills`, `--skill <path>`,
  `PI_OFFLINE`, `--mode json`.

**Confirmed problems:**
1. `install.sh` uses `$PWD` — breaks when run outside the repo root.
2. `uninstall.sh` `rm -f`s skill entries without symlink-ownership checks — can destroy
   pre-existing real skill directories.
3. `run_eval.py` hard-codes `/home/dosynk/.pi/agent/bin/pi`; no model/provider selection; no
   configuration switching for the 5 benchmark configs.
4. Eval metadata mismatch: `evals/evals.json` (`expectations`) vs `grade_eval.py`
   (`eval_metadata.json` → `assertions`); evals 3 & 4 never actually run.
5. Skills contain unverified API anchors (`core:math log_f64`, `core:mem` shapes, `core:fmt` verbs)
   — flagged TODO in `workspace/plan.md`.
6. Router skill routes "exactly one sub-skill" — too restrictive for multi-topic tasks.
7. `extensions/odin.ts` has no timeout/cancellation handling; weak exit-code reporting.
8. Only 4 evals; requirement is ~20 areas + a 5-configuration matrix.

**External repos (studied at source level):**
| Repo | License | Value | Integration decision |
|---|---|---|---|
| `jwdevantier/skilled-labour` | BSD-2-Clause | `load_skill` tool + compact skill list for small models | **git submodule** `vendor/skilled-labour`, pinned commit, wired by scripts |
| `jwdevantier/odecl` | BSD-2 (SPDX + LICENSES/) | Declaration CLI on `core:odin/parser`: `ls`/`show`/`apropos` | **git submodule** `vendor/odecl`, pinned commit, built inside project dir |
| `jwdevantier/pi.odin.lang.overview` | none (all rights reserved) | docs fetch→Markdown converter (cheerio/turndown), TOC-id tools | **git submodule** `vendor/pi.odin.lang.overview`, pinned commit, converter deps `npm ci`; attribution + license caveat in README |
| `jwdevantier/pi.odin.skills` | none | ~15-line `resources_discover` pattern + monolithic SKILL.md | **Not added**: functionality is subsumed by our modular skills + install scripts; pattern adopted by reference only (reimplement-style). Flagged here for reviewer sign-off. |

**Dependency mechanism (user decision):** literal **git submodules** under `vendor/`, treated as
updatable pinned dependencies. Commits are permitted in this project (no push without explicit
approval). Build artifacts (`vendor/odecl/.build` output, `node_modules`, docs cache) go in
gitignored paths (`.build/`, cache under `workspace/`) to avoid pollution.

## Approach

0. **Git workflow (user decision):** all work happens on a dedicated feature branch
   (e.g. `feat/qwen4-odin-env`) cut from current `main`; every commit lands there. Only at the
   very end is the branch **merged into `main`** locally. No pushes without explicit approval.
1. **Vendor externals as pinned submodules** — `git submodule add` for skilled-labour, odecl,
   lang.overview at recorded commit SHAs (odecl HEAD at research time: `ac68703…`); commit SHAs
   recorded in `workspace/deps.lock`; `.gitmodules` committed locally (no push).
2. **Build odecl inside the project** — `odin build vendor/odecl -out:.build/odecl` during
   install (idempotent: skip if binary exists and source unchanged); smoke-test `ls/show/apropos`.
   A thin repo extension `extensions/odin-decl.ts` exposes it as a pi tool (or passthrough via the
   existing `odin` tool's `doc`-adjacent commands) so the model gets authoritative signatures.
3. **Docs integration** — install runs `vendor/pi.odin.lang.overview`'s `convert.js` once to fetch
   `https://odin-lang.org/docs/overview/` → Markdown cache (gitignored `workspace/odin-docs/`);
   its `index.ts` extension exposes `_toc`/`_section`/`_find`; offline fallback reads the cache;
   refresh is an explicit reproducible command; failed refresh keeps the old cache.
4. **Skill loader** — symlink/adapt `vendor/skilled-labour/index.ts` as an extension providing
   `load_skill`; BSD-2 attribution retained; verify it coexists with native Pi skill discovery
   (no duplicate tool names, no broken prompt-block stripping on pi 1.8.0).
5. **Skill improvements** — verify every API anchor by compiling probe programs against
   `/usr/lib/odin`; fix composite routing in `skills/odin/SKILL.md` (allow multi-skill routing for
   multi-topic tasks); add missing coverage where cheap (slices, `when`/`using`, foreign import
   conventions, error handling, package layout, stdlib map pointing at odecl/docs tools).
6. **Compiler feedback loop** — `extensions/odin.ts`: per-command timeout (default 120 s,
   configurable), kill-on-timeout/cancel, explicit exit-code + duration reporting, output caps,
   clear "odin not found" error.
7. **Scripts** — rewrite `install.sh` (repo root from script location; idempotent; symlink-ownership
   checks for skills AND extensions; conflict handling; submodule init + odecl build + docs convert)
   and `uninstall.sh` (remove only repo-owned symlinks; remove `.build/` artifact; optional
   `--remove-deps` for submodule deinit).
8. **Benchmark harness** — generalize `run_eval.py`: `--config A|B|C|D|E` maps to isolated
   `--agent-dir workspace/bench/agents/<config>` dirs (each with models.json symlink + intended
   skills/extensions), fixed `--model rustingstrata/Qwen4-35B-A3B-GSQ-RCO-IQ2_S`, sampling pinned
   from models.json, `PI_OFFLINE` where appropriate, per-run metrics/timing/grading.
   Configs: A no skills; B original skills (git snapshot of current skills); C improved skills;
   D improved skills + loader; E full system (skills + loader + docs + odecl + compiler tool).
9. **Eval expansion** — ~20 evals across the required areas, each with `eval_metadata.json`
   (prompt, assertions, automatic checks, timeout) matching the grader's expectations; grading
   prefers compile/run/test assertions over text matching.
10. **Measured subset** — run a representative subset (target: eval 1 × all 5 configs, plus a
    multi-topic eval through E) to produce real benchmark numbers; document the full-matrix command.
11. **Docs & report** — update `README.md`, sync `workspace/plan.md`, maintain
    `workspace/implementation-log.md`, write `workspace/implementation-report.md` (16 sections).

## Files to modify

- `.gitmodules` (new — submodule entries), `.gitignore` (`.build/`, docs cache, bench outputs)
- `vendor/skilled-labour/`, `vendor/odecl/`, `vendor/pi.odin.lang.overview/` (submodule checkouts)
- `install.sh`, `uninstall.sh` (rewrite: path safety, idempotence, submodule/build wiring)
- `extensions/odin.ts` (timeout/cancellation/reporting)
- `extensions/odin-decl.ts` (new — odecl tool surface)
- `skills/odin/SKILL.md` (composite routing) + the 10 sub-skills (verified anchors, coverage gaps)
- `evals/evals.json` + per-eval `eval_metadata.json` (expanded set, grader-compatible)
- `workspace/eval_tools/run_eval.py`, `workspace/eval_tools/grade_eval.py` (config matrix,
  configurable pi binary/model, generalized grading)
- `README.md`, `workspace/plan.md`, `workspace/deps.lock` (new),
  `workspace/implementation-log.md` (new), `workspace/implementation-report.md` (new),
  `workspace/implementation-plan.md` (this file — checklist maintained)

## Reuse

- `run_eval.py` pi-JSONL parsing (usage tokens, `agent_settled`) — generalize, keep structure.
- `grade_eval.py` pattern: `odin` subprocess assertions, evidence strings, `manual:true` flags.
- `install.sh`'s existing symlink-ownership check (extensions) — extend to skills.
- `skills/odin/SKILL.md` router structure — extend for multi-topic routing, don't replace.
- skilled-labour `load_skill` + frontmatter-stripping logic (BSD-2, attributed, submodule).
- lang.overview converter + TOC-id scheme (`[5.1.1]`) + `_toc`/`_section`/`_find` tool surface.
- odecl `ls/show/apropos` on Odin's own parser — authoritative, no reimplementation.
- Pi flags for isolation: `--agent-dir`, `--model`, `-e/-ne`, `-ns/--skill`, `PI_OFFLINE`.

## Steps

### Phase A — Vendoring & infrastructure
- [x] Create feature branch `feat/qwen4-odin-env` from `main`; all subsequent commits on it
- [x] `git submodule add` skilled-labour, odecl, pi.odin.lang.overview at pinned commits; record SHAs in `workspace/deps.lock`; commit `.gitmodules` on the feature branch (no push)
- [x] Update `.gitignore` for `.build/`, docs cache, bench run outputs
- [x] `npm ci` in `vendor/pi.odin.lang.overview` (document offline fallback)
- [x] Build odecl: `odin build vendor/odecl -out:.build/odecl`; smoke-test `ls`, `show core:fmt`, `apropos`
- [x] Rewrite `install.sh` (script-location repo root, idempotent, symlink-ownership checks, submodule init, odecl build, docs convert, loader wiring)
- [x] Rewrite `uninstall.sh` (ownership-checked removal, artifact cleanup, optional `--remove-deps`)
- [x] Verify: dry-run install/uninstall in temp HOME; `bash -n`; confirm pre-existing skill dirs survive

### Phase B — Extensions & skills
- [x] `extensions/odin.ts`: timeouts, cancellation/kill, exit-code + duration reporting, output caps, missing-binary error
- [x] `extensions/odin-decl.ts`: expose odecl `ls/show/apropos` to the model
- [x] Docs integration: convert Overview → cached Markdown; wire `_toc/_section/_find`; stale/failed-refresh handling; offline cache read
- [x] Skill loader: adapt `vendor/skilled-labour/index.ts`; verify coexistence with native Pi skill discovery on pi 1.8.0
- [x] Skills: compile-verify all API anchors against `/usr/lib/odin`; fix anchors; composite routing in router skill; fill coverage gaps
- [x] Verify: headless `pi --mode json` smoke tests for each extension tool incl. timeout path; skill probes compile clean

### Phase C — Evaluation & benchmark
- [x] Expand evals to ~20 areas with grader-compatible `eval_metadata.json`; generic grader
- [x] Generalize `run_eval.py`: `--config A–E` via isolated agent dirs, `--model rustingstrata/Qwen4-35B-A3B-GSQ-RCO-IQ2_S`, pinned sampling, metrics/timing
- [x] Smoke-run 1 eval × 5 configs; fix harness issues
- [x] Run representative measured subset; record real results (tokens, elapsed, tool calls, pass/fail)
- [x] Document full-matrix run command; note IQ2_S quant vs task's GGUF naming

### Phase D — Docs & reporting
- [x] Update `README.md` (install, loader, docs, odecl, benchmark usage; attributions + license notes)
- [x] Sync `workspace/plan.md`; maintain `workspace/implementation-log.md` per task
- [ ] Write `workspace/implementation-report.md` (16 required sections + concise summary)
- [ ] Final verification sweep: re-run available tests; confirm feature-branch status clean
- [ ] Merge `feat/qwen4-odin-env` into `main` locally (no push); confirm `main` status clean

## Verification

- Scripts: `bash -n`; temp-HOME dry runs prove symlink safety + idempotence; pre-existing dirs untouched.
- Skills: every API anchor backed by a compiling probe program against `/usr/lib/odin`.
- Extensions: loaded in headless pi (`--mode json --agent-dir …`), each tool exercised incl. timeout/cancel path; exit codes reported.
- odecl: `ls`/`show`/`apropos` smoke outputs match known stdlib declarations.
- Docs: cached Markdown exists, TOC ids resolve, `_section`/`_find` return real content; refresh failure preserves cache.
- Benchmark: smoke subset runs end-to-end with metrics + grading; results recorded verbatim in report (no fabricated numbers).
- Report: all 16 sections present; Git status + `/reload` requirement stated.

## Open risks / notes

- Unlicensed repos (lang.overview) as submodules: referenced, not copied into our tree; attribution
  in README; flagged for reviewer sign-off (pi.odin.skills deliberately excluded — see table).
- Network needed at setup: submodule clones, `npm ci`, Overview fetch. If unavailable, document and
  continue with cached/offline paths.
- Local CPU inference of a 35B IQ2_S model is slow; full 100-run matrix likely takes hours — subset
  measured per user decision.
- Context window 81920 with skill-list + docs tools: monitor token usage in benchmarks; loader's
  compact skill list mitigates prompt bloat for config D/E.