#!/usr/bin/env bash
# Installs the `capture` command on this Mac. Safe to run again (it also updates).
#   ./cli/install.sh
# It copies the CLI to ~/.local/share/avemo-capture (so it keeps working when this
# checkout or workspace is deleted), installs its one dependency, downloads the
# browser it needs, and links `capture` into ~/.local/bin.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="${CAPTURE_HOME:-$HOME/.local/share/avemo-capture}"
BIN="${CAPTURE_BIN:-$HOME/.local/bin}"

command -v node >/dev/null || { echo "node not found. Install Node (fnm) first." >&2; exit 1; }
command -v pnpm >/dev/null || { echo "pnpm not found. Install pnpm first." >&2; exit 1; }

mkdir -p "$DEST" "$BIN"
# Copy only the tool itself, never node_modules or tests.
rm -rf "$DEST/lib"
cp -R "$SRC/capture.mjs" "$SRC/lib" "$SRC/package.json" "$DEST/"
[ -f "$SRC/pnpm-lock.yaml" ] && cp "$SRC/pnpm-lock.yaml" "$DEST/"
chmod +x "$DEST/capture.mjs"

( cd "$DEST" && pnpm install --prod --silent )
( cd "$DEST" && ./node_modules/.bin/playwright-core install chromium )

ln -sfn "$DEST/capture.mjs" "$BIN/capture"
echo "Installed: $BIN/capture -> $DEST/capture.mjs"
case ":$PATH:" in *":$BIN:"*) ;; *) echo "Note: $BIN is not on your PATH. Add it to your shell profile." ;; esac
"$BIN/capture" --version
