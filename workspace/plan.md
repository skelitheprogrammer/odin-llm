# Plan

Goal: Odin skills collection for coding sessions.

Done this round:
- 11 SKILL.md files written with real signatures (fmt/log/math/mem verified via installed docs + smoke checks).
- Meta skill routing kept.
- evals.json finalized (round 2).
- install.sh verified (11 symlinks); uninstall.sh verified removal.

Open (for future sessions):
- ~~Unverified skill anchors~~ RESOLVED 2026-12-09: all API anchors compile-verified against /usr/lib/odin (probes in workspace/anchor-probes/, logged verbatim).
- ~~evals.json cases 3/4 not run~~ RESOLVED: eval suite rebuilt to 20 machine-checkable evals; generic grader; measured subset run (see implementation-log).
- External ecosystem investigated 2026-12-07 (jwdevantier: pi.odin.skills, skilled-labour, pi.odin.lang.overview, odecl; clones at /tmp/jw-investigate, ephemeral). Proposal: keep odin-llm as core; adopt odecl-style stdlib introspection (runtime ground truth — fixes the unverified-anchors gap), optionally lang-overview-style docs access, optionally skilled-labour load_skill for local/small models. Their SKILL.md content has compiler-broken snippets (struct commas, `for ... i += do`) — do not copy verbatim.
  STATUS: implemented as literal git submodules under vendor/, pinned in workspace/deps.lock. pi.odin.skills NOT vendored (no license upstream); pattern subsumed by modular skills + install scripts.
- EBNF grammar research artifact: workspace/odin.ebnf (Odin EBNF) — GBNF conversion not produced; judged not needed for skills; removed from disk (recoverable from tarball).
- Examples/demo.odin: not vendored into skills; skills reference official docs/examples instead.

## Eval loop (iteration-1) - 2026-12-07
- Baseline = pre-fix snapshot (workspace/skill-snapshot); with-skill = fixed current skills.
- 4 evals (primes-fmt, testing-helper, union-shared-nil, foreign-c-binding) x 2 configs (new_skill/old_skill) = 8 runs, all graded.
- Result: new_skill 100%, old_skill 100%, delta +0.00 - all ties.
- Finding: evals test facts the model knows from pretraining; skills are consulted but overridden. Accuracy fixes verified via compiler probes but not measurably impactful on these evals.
- Eval-3 flaky (thinking spirals -> timeouts; re-runs needed for both configs).
- Artifacts: workspace/iteration-1/{benchmark.json,benchmark.md,review.html,benchmark-notes.json}, workspace/eval_tools/{run_eval.py,grade_eval.py}.

## Odin pi extension validation + fix - 2026-12-07
- Validated ~/.pi/agent/extensions/odin.ts: spawns `odin` correctly (shell:false), reports exit codes + STDOUT/STDERR, truncates at 120k, surfaces the `-file` hint. No functional bug found.
- Issue: promptGuidelines over-encouraged `build` ("compile the project"), omitted `test` entirely, and gave no directory-vs-file / `-file` rule -> models over-build after tests, producing failed tool calls.
- Fix: rewrote promptGuidelines to map intent->subcommand (check=verify w/o binary, run=needs main, build=needs main/produce executable, test=run tests, doc), state the DIRECTORY-vs-`-file` rule, and warn: use check not build to verify; never build again after tests/checks already pass.
- Verified: file parses (node --check OK); fresh pi smoke test loads the extension and injects the new guidelines into system-prompt rules (rc=0, agent_settled).

## Odin extension moved into repo + install scripts - 2026-12-07
- Copied ~/.pi/agent/extensions/odin.ts -> repo extensions/odin.ts (repo is now the source of truth; live path is a symlink to it).
- install.sh: now also symlinks extensions/* -> ~/.pi/agent/extensions/ (alongside skills).
- uninstall.sh: removes extension symlinks only (guard `[ -L ]`), so a real non-repo file is left untouched.
- Verified: install/uninstall round-trip OK; symlinked extension parses (node --check exit 0) and loads in pi (smoke rc=0, agent_settled).

## GitHub release prep - 2026-12-07
- Rebuilt git from scratch on branch `main`; prior history backed up to /home/dosynk/odin-llm-git-backup.tar.gz (restore point, 1208 entries).
- .gitignore excludes dev/local cruft: .pi/ (pi tooling + vendored node_modules), __pycache__/*.pyc, build artifacts, .DS_Store.
- Removed from disk (recoverable from the tarball): workspace/odin.ebnf (unrelated ODIN-L grammar, not Odin), workspace/skill-snapshot (outdated baseline), workspace/iteration-1 (eval logs).
- Release commit set (20 files): skills/, extensions/odin.ts, install.sh, uninstall.sh, evals/, workspace/{plan.md, eval_tools/}, .gitignore. (prompt.md and eval-notes.md removed — eval-notes' unverified-anchor notes folded into the Open section above.)
- Verified: fresh clone to /tmp contains all 20 release files; .pi/, prompt.md, eval-notes.md, iteration-1, skill-snapshot, odin.ebnf absent.
- Published: private GitHub repo https://github.com/skelitheprogrammer/odin-llm; origin set, main pushed (tracking origin/main).

## Qwen4 env buildout (Phases A–D) - 2026-12-09
- Feature branch `feat/qwen4-odin-env` cut from main; commits only on branch; local merge to main at the end (no push).
- Phase A: literal git submodules vendor/{skilled-labour,odecl,pi.odin.lang.overview} pinned in workspace/deps.lock; .gitignore extended (.build/, docs cache, bench runs); npm ci in lang-overview submodule; odecl built to .build/odecl and smoke-tested; install.sh/uninstall.sh rewritten (idempotent, ownership-checked, PI_CODING_AGENT_DIR-aware); temp-HOME dry runs verified.
- Phase B: extensions/odin.ts timeouts+cancellation+SIGTERM→SIGKILL+output caps; extensions/odin-decl.ts (ls/show/apropos via odecl); extensions/odin-docs.ts (overview TOC/section/find, /odin-fetch-overview); skill loader wired from vendor/skilled-labour; all skill API anchors compiler-verified with probes in workspace/anchor-probes/; headless smoke tests incl. timeout + missing-cache paths (step 14).
- Phase C: evals expanded to 20 machine-checkable areas; generic grader engine; run_eval.py config ladder A–E with isolated agent dirs + pinned models.json; measured subset recorded verbatim (eval 1 × A–E, evals 19/20 × E); BENCH.md documents full matrix + IQ2_S naming caveat.
- Phase D: README.md written (attributions/licenses; no invented license for odin-llm itself); implementation-report.md with 16 sections.
- Note: interactive session uses provider llama.cpp — benchmark pins rustingstrata/Qwen4-35B-A3B-GSQ-RCO-IQ2_S explicitly; sampling pinned via models.json copy.
