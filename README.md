# odin-llm

An Odin-language development environment for the [pi](https://github.com/earendil-works/pi-mono) coding agent, tuned for local LLM inference (OpenAI-compatible routers, e.g. llama.cpp-served GGUF models). It bundles: compiler-driven skills, a declaration lookup tool, a language-overview docs tool, an eval suite, and a benchmark harness.

## What's in the box

| Component | Path | Purpose |
|-----------|------|---------|
| Skills | `skills/` | Modular Odin skills (syntax, fmt, log, math, mem, testing, directives, attributes, sdl3, optimize) + router `skills/odin`. Every API anchor is backed by a compiling probe in `workspace/anchor-probes/`. |
| Extensions | `extensions/` | `odin.ts` (run/check/build/test with timeout + SIGTERM→SIGKILL, output cap, subcommand whitelist), `odin-decl.ts` (`odin_decl`: ls/show/apropos via odecl), `odin-docs.ts` (`odin_lang_overview_toc/_section/_find` from the fetched overview). |
| Install/uninstall | `install.sh`, `uninstall.sh` | Idempotent wiring into the pi agent dir (`PI_CODING_AGENT_DIR`); skill symlinks, loader extension, odecl build, docs fetch. Uninstall only removes repo-owned links. |
| Evals | `evals/evals.json` | 20 machine-checkable evals (compile/run/test assertions preferred over text matching). |
| Harness | `workspace/eval_tools/` | `run_eval.py` (config ladder A–E, isolated agent dirs, pinned models.json), `grade_eval.py` (generic assertion engine), `harness_common.py`, `BENCH.md` (full-matrix instructions). |

## Setup

```sh
git submodule update --init vendor/skilled-labour vendor/odecl vendor/pi.odin.lang.overview
./install.sh        # needs network for npm ci + docs fetch (cached afterwards)
```

Restart pi (extensions do not hot-reload; `/reload` does not cover these paths — restart the session).

## Model / provider

The benchmark provider is `rustingstrata` serving `Qwen4-35B-A3B-GSQ-RCO-IQ2_S`
(registered in the user's `models.json` with pinned sampling). The task brief's
"*GGUF" naming refers to this IQ2_S quant. CPU inference is slow (tens of seconds
to minutes per eval turn) — budget accordingly; see `workspace/eval_tools/BENCH.md`.

## Running an eval

```sh
cd workspace/eval_tools
python3 run_eval.py --eval 1 --config E --run 1 --timeout 600
python3 grade_eval.py --eval 1 --config E --run 1
```

Configs: A bare compiler tool · B original skills · C improved skills · D + loader · E full system.

## Vendored dependencies & attribution

All vendored code is a literal git submodule under `vendor/`, pinned in `workspace/deps.lock`:

| Repo | License | Vendored as |
|------|---------|-------------|
| [skilled-labour](https://github.com/jwdevantier/skilled-labour.git) | BSD-2-Clause (license file preserved) | `vendor/skilled-labour` — skill-loader extension |
| [odecl](https://github.com/jwdevantier/odecl.git) | BSD-3-Clause/BSD-2-Clause SPDX (`LICENSES/` preserved) | `vendor/odecl` — declaration lookup binary |
| [pi.odin.lang.overview](https://github.com/jwdevantier/pi.odin.lang.overview.git) | **No LICENSE file upstream** | `vendor/pi.odin.lang.overview` — overview conversion + TOC tool. Attribution retained in its README; treat usage as unlicensed pending upstream clarification. |

`pi.odin.skills` is deliberately **not** vendored (no license upstream); its discovery pattern is subsumed by this repo's modular skills + install scripts.

Upstream licenses are preserved verbatim inside each submodule; odin-llm itself has no LICENSE file yet (intentionally not invented).

## Workspace

`workspace/` holds implementation artifacts: `implementation-plan.md`, `implementation-log.md`, `deps.lock`, `anchor-probes/`, `eval_tools/`, and gitignored caches/outputs (`workspace/odin-docs/`, `workspace/bench/`).