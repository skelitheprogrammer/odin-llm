#!/bin/bash
set -euo pipefail

SKILLS_TARGET="$HOME/.pi/agent/skills"
EXTENSIONS_TARGET="$HOME/.pi/agent/extensions"

# Skills: remove symlinks installed by install.sh.
for d in skills/*/; do
  name=$(basename "$d")
  rm -f "$SKILLS_TARGET/$name"
done

# Extensions: remove only symlinks pointing into this repo; leave real files alone.
for f in extensions/*; do
  [ -e "$f" ] || continue
  name=$(basename "$f")
  target="$EXTENSIONS_TARGET/$name"
  if [ -L "$target" ]; then
    rm -f "$target"
  fi
done