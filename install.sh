#!/usr/bin/env bash
# opencode-codegraph installer — CodeGraph context injection for OpenCode 2.
# Idempotent; safe to re-run after updates, config regeneration, or on a fresh
# machine. Never force-overwrites the plugin: a differing existing file is
# backed up first.
#
# Steps:
#   1. ensure the codegraph CLI is installed (official upstream installer)
#   2. wire CodeGraph into OpenCode (surgical: mcp.servers entry + marker-fenced
#      AGENTS.md block, via upstream's own installer)
#   3. install this repo's hook plugin as a flat file in the plugins directory
#      (the load pattern verified on OpenCode 2.x)

set -euo pipefail

REPO_RAW="https://raw.githubusercontent.com/meas1-hue/opencode-codegraph/main"
PLUGIN_NAME="codegraph-hook.ts"

say() { printf '%s\n' "$*"; }

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
src="$here/plugins/$PLUGIN_NAME"
if [ ! -f "$src" ]; then
  say "Fetching $PLUGIN_NAME from $REPO_RAW ..."
  src="$(mktemp)"
  curl -fsSL "$REPO_RAW/plugins/$PLUGIN_NAME" -o "$src"
fi

# 1. CLI (honor the default install path even when ~/.local/bin is not on PATH)
cg="$(command -v codegraph || true)"
if [ -z "$cg" ] && [ -x "$HOME/.local/bin/codegraph" ]; then
  cg="$HOME/.local/bin/codegraph"
fi
if [ -z "$cg" ]; then
  say "Installing codegraph CLI ..."
  curl -fsSL https://raw.githubusercontent.com/colbymchenry/codegraph/main/install.sh | DO_NOT_TRACK=1 CODEGRAPH_TELEMETRY=0 sh
  cg="$HOME/.local/bin/codegraph"
fi

# 2. Official OpenCode wiring — surgical JSONC edit + marker-fenced AGENTS.md block.
say "Wiring codegraph into OpenCode ..."
DO_NOT_TRACK=1 CODEGRAPH_TELEMETRY=0 "$cg" install --target=opencode --location=global --yes

# 3. Hook plugin.
dest_dir="${XDG_CONFIG_HOME:-$HOME/.config}/opencode/plugins"
dest="$dest_dir/$PLUGIN_NAME"
mkdir -p "$dest_dir"
if [ -f "$dest" ] && ! cmp -s "$dest" "$src"; then
  backup="$dest.bak-$(date +%s)"
  cp "$dest" "$backup"
  say "Existing plugin differed; backed up to $backup"
fi
cp "$src" "$dest"
say "Installed $dest"

say ""
say "Done. Index repos once with:  codegraph init --local-only"
say "Injection receipts: ~/.local/state/opencode/codegraph-hook.log"
