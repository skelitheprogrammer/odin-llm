# Odin skills collection

Odin-language skills for the pi coding agent: a meta routing skill that
dispatches a request to the right sub-skill, covering syntax, attributes,
directives, fmt, log, math, mem, optimization, SDL3, and testing.

## Layout

- `skills/odin/SKILL.md` — meta router: classifies the request and points to the matching sub-skill.
- `skills/odin-*/SKILL.md` — sub-skills (syntax, attributes, directives, fmt, log, math, mem, optimize, sdl3, testing).
- `extensions/odin.ts` — pi extension exposing the `odin` tool (run / build / check / test / doc).
- `install.sh` / `uninstall.sh` — symlink skills + extensions into `~/.pi/agent`.
- `evals/evals.json` + `workspace/eval_tools/` — eval harness for measuring skill quality across iterations.
- `workspace/plan.md` — running session notes.

## Distribution

- `./install.sh` symlinks each `skills/*/` into `~/.pi/agent/skills/` and each `extensions/*` into `~/.pi/agent/extensions/`.
- `./uninstall.sh` removes those symlinks (only link-owned entries are touched).