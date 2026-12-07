# Odin skills collection

Long-running goal: build a collection of Odin programming language skills for
coding sessions, plus a meta skill that routes requests to the right sub-skill.

## Layout

- `skills/odin/SKILL.md` — meta routing skill (stub)
- Framework experiments run in `framework/plannotator`, `framework/anthropic-skill`
- `master` is the empty baseline; skills are developed per-framework in each branch
## Distribution
- `install.sh` symlinks each `skills/*/` into `~/.pi/agent/skills/`
- `uninstall.sh` removes those symlinks
