#!/bin/bash
set -euo pipefail

# Install pi skills and extensions from this repo into ~/.pi/agent.
SKILLS_TARGET="$HOME/.pi/agent/skills"
EXTENSIONS_TARGET="$HOME/.pi/agent/extensions"

mkdir -p "$SKILLS_TARGET" "$EXTENSIONS_TARGET"

# Skills: symlink each skills/<name> directory.
for d in skills/*/; do
  name=$(basename "$d")
  ln -sfn "$PWD/$d" "$SKILLS_TARGET/$name"
done

# Extensions: symlink each extensions/<file>.
for f in extensions/*; do
  [ -e "$f" ] || continue
  name=$(basename "$f")
  ln -sfn "$PWD/$f" "$EXTENSIONS_TARGET/$name"
done