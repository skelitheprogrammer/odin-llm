#!/usr/bin/env bash
set -euo pipefail

# Install pi skills and extensions from this repo into the pi agent directory.
#
# - Repo root is derived from this script's location (safe from any cwd).
# - Idempotent: re-running refreshes repo-owned symlinks, rebuilds odecl only
#   when sources changed, and fetches the docs cache only when missing.
# - Conflict-safe: never overwrites a target that is not a symlink into this
#   repo (pre-existing real skills/extensions are skipped with a warning).

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENT_DIR="${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}"
SKILLS_TARGET="$AGENT_DIR/skills"
EXTENSIONS_TARGET="$AGENT_DIR/extensions"

warn() { printf 'warning: %s\n' "$*" >&2; }
info() { printf '%s\n' "$*"; }

mkdir -p "$SKILLS_TARGET" "$EXTENSIONS_TARGET"

# link_safe <source-abs> <target-path>
# Links source -> target only if target is absent or already a symlink pointing
# into this repo. Real files/dirs or foreign symlinks are left untouched.
link_safe() {
  local src="$1" dst="$2" name
  name="$(basename "$dst")"
  if [ -L "$dst" ]; then
    local cur
    cur="$(readlink "$dst")"
    case "$cur" in
      "$REPO_ROOT"/*) ln -sfn "$src" "$dst"; return 0 ;;
      *) warn "skipping '$name': $dst is a symlink to a foreign target ($cur)"; return 0 ;;
    esac
  elif [ -e "$dst" ]; then
    warn "skipping '$name': $dst already exists and is not a repo symlink — leaving it alone"
    return 0
  fi
  ln -s "$src" "$dst"
}

# --- Skills ---------------------------------------------------------------
for d in "$REPO_ROOT"/skills/*/; do
  [ -d "$d" ] || continue
  name="$(basename "$d")"
  link_safe "${d%/}" "$SKILLS_TARGET/$name"
done

# --- Extensions -----------------------------------------------------------
for f in "$REPO_ROOT"/extensions/*; do
  [ -e "$f" ] || continue
  name="$(basename "$f")"
  link_safe "$f" "$EXTENSIONS_TARGET/$name"
done

# --- Skill loader (vendored, BSD-2-Clause, attributed) --------------------
if [ -f "$REPO_ROOT/vendor/skilled-labour/index.ts" ]; then
  link_safe "$REPO_ROOT/vendor/skilled-labour/index.ts" "$EXTENSIONS_TARGET/load-skill.ts"
else
  warn "vendor/skilled-labour missing — run 'git submodule update --init' first; loader not installed"
fi

# --- Submodules ----------------------------------------------------------
if command -v git >/dev/null && git -C "$REPO_ROOT" rev-parse --git-dir >/dev/null 2>&1; then
  if ! git -C "$REPO_ROOT" submodule update --init --recursive \
       vendor/skilled-labour vendor/odecl vendor/pi.odin.lang.overview 2>/dev/null; then
    warn "submodule init failed (offline?); continuing with whatever is already checked out"
  fi
else
  warn "not a git checkout; vendor/ must be populated manually"
fi

# --- lang.overview converter dependencies --------------------------------
OVERVIEW_DIR="$REPO_ROOT/vendor/pi.odin.lang.overview"
if [ -f "$OVERVIEW_DIR/package-lock.json" ] && [ ! -d "$OVERVIEW_DIR/node_modules" ]; then
  if command -v npm >/dev/null; then
    info "installing overview converter dependencies (npm ci)…"
    if ! (cd "$OVERVIEW_DIR" && npm ci --silent); then
      warn "npm ci failed (offline?); docs tools will stay unavailable until dependencies install"
    fi
  else
    warn "npm not found; cannot install overview converter dependencies"
  fi
fi

# --- Docs cache (fetch official Overview -> gitignored Markdown) ----------
DOCS_DIR="$REPO_ROOT/workspace/odin-docs"
mkdir -p "$DOCS_DIR"
if [ ! -f "$DOCS_DIR/overview.md" ] || [ ! -f "$DOCS_DIR/overview.index.json" ]; then
  if command -v node >/dev/null && [ -d "$OVERVIEW_DIR/node_modules" ]; then
    info "fetching Odin language overview into $DOCS_DIR …"
    # convert.js writes overview.md + overview.index.json; a failed fetch
    # throws before writing, so an existing valid cache is never destroyed.
    if ! (cd "$OVERVIEW_DIR" && node convert.js "https://odin-lang.org/docs/overview/" "$DOCS_DIR/overview.md"); then
      warn "overview fetch failed (offline?); existing cache (if any) is preserved"
    fi
  else
    warn "node/deps unavailable; skipping overview fetch (cache stays empty)"
  fi
else
  info "overview docs cache already present — skipping fetch (refresh: delete $DOCS_DIR and re-run, or /odin-fetch-overview)"
fi

# --- odecl build (idempotent) --------------------------------------------
ODECL_SRC="$REPO_ROOT/vendor/odecl"
ODECL_BIN="$REPO_ROOT/.build/odecl"
if [ -d "$ODECL_SRC" ] && command -v odin >/dev/null; then
  stale=0
  if [ ! -f "$ODECL_BIN" ]; then
    stale=1
  else
    newest="$(find "$ODECL_SRC" -name '*.odin' -newer "$ODECL_BIN" -print -quit 2>/dev/null)"
    [ -n "$newest" ] && stale=1
  fi
  if [ "$stale" = 1 ]; then
    info "building odecl into $ODECL_BIN …"
    mkdir -p "$REPO_ROOT/.build"
    if ! (cd "$REPO_ROOT" && odin build "$ODECL_SRC" -out:"$ODECL_BIN"); then
      warn "odecl build failed; declaration tools will be unavailable"
    fi
  else
    info "odecl binary up to date — skipping build"
  fi
elif [ ! -d "$ODECL_SRC" ]; then
  warn "vendor/odecl missing — declaration tools unavailable (run git submodule update --init)"
else
  warn "odin not on PATH — cannot build odecl"
fi

info "install complete (agent dir: $AGENT_DIR)"
info "start a fresh pi session (/reload or restart) to pick up skills and extensions"