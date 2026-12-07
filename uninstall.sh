#!/usr/bin/env bash
set -euo pipefail

# Remove what install.sh placed into the pi agent directory.
#
# - Removes ONLY symlinks that point into this repo; real files, real skill
#   directories, and foreign symlinks are never touched.
# - Removes the locally built odecl binary.
# - With --remove-deps: deinits the vendored submodules and deletes their
#   checkouts (the .gitmodules entries remain until you commit their cleanup).
# - The generated docs cache and bench outputs are left in place by default.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENT_DIR="${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}"
SKILLS_TARGET="$AGENT_DIR/skills"
EXTENSIONS_TARGET="$AGENT_DIR/extensions"

REMOVE_DEPS=0
for arg in "$@"; do
  case "$arg" in
    --remove-deps) REMOVE_DEPS=1 ;;
    *) printf 'unknown option: %s\n' "$arg" >&2; exit 2 ;;
  esac
done

warn() { printf 'warning: %s\n' "$*" >&2; }

# unlink_if_repo_owned <target-path>: remove only symlinks resolving into repo
unlink_if_repo_owned() {
  local dst="$1" name
  name="$(basename "$dst")"
  if [ -L "$dst" ]; then
    local cur
    cur="$(readlink "$dst")"
    case "$cur" in
      "$REPO_ROOT"/*) rm -f "$dst"; info "removed $name" ;;
      *) warn "left $name alone (symlink to foreign target: $cur)" ;;
    esac
  elif [ -e "$dst" ]; then
    warn "left $name alone (not a symlink — pre-existing content)"
  fi
}

info() { printf '%s\n' "$*"; }

for d in "$REPO_ROOT"/skills/*/; do
  [ -d "$d" ] || continue
  unlink_if_repo_owned "$SKILLS_TARGET/$(basename "$d")"
done

for f in "$REPO_ROOT"/extensions/*; do
  [ -e "$f" ] || continue
  unlink_if_repo_owned "$EXTENSIONS_TARGET/$(basename "$f")"
done

unlink_if_repo_owned "$EXTENSIONS_TARGET/load-skill.ts"

# Build artifact
if [ -f "$REPO_ROOT/.build/odecl" ]; then
  rm -f "$REPO_ROOT/.build/odecl"
  info "removed .build/odecl"
fi

if [ "$REMOVE_DEPS" = 1 ]; then
  if command -v git >/dev/null && git -C "$REPO_ROOT" rev-parse --git-dir >/dev/null 2>&1; then
    for name in skilled-labour odecl pi.odin.lang.overview; do
      if [ -d "$REPO_ROOT/vendor/$name" ]; then
        git -C "$REPO_ROOT" submodule deinit -f "vendor/$name" 2>/dev/null || true
        rm -rf "$REPO_ROOT/vendor/$name"
        info "deinit + removed vendor/$name"
      fi
    done
    warn ".gitmodules entries were NOT removed; commit that cleanup yourself if desired"
  else
    warn "not a git checkout; remove vendor/ manually"
  fi
fi

info "uninstall complete (agent dir: $AGENT_DIR)"