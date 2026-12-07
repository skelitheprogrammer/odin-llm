# Plan

Goal: Odin skills collection for coding sessions.

Done this round:
- 11 SKILL.md files written with real signatures (fmt/log/math/mem verified via installed docs + smoke checks).
- Meta skill routing kept.
- evals.json finalized (round 2).
- install.sh verified (11 symlinks); uninstall.sh verified removal.

Open (for future sessions):
- Unverified skill anchors (documented, not compile-checked): core:math log_f64 etc. via pkg docs; core:mem API shapes; core:fmt verbs. (math binomial passed smoke; core:fmt print routines verified by compile.)
- evals.json cases 3 (union-shared-nil) and 4 (foreign-c-binding) are defined but not yet run/verified (only eval-1 primes-fmt and eval-2 testing-helper have results).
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
