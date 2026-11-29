#!/usr/bin/env bash
# Felicity updater. Safe to run directly or through:
# curl -fsSL https://raw.githubusercontent.com/Wanjohimoses26/Felicity/main/felicity/update.sh | bash
set -euo pipefail
REPO="${FELICITY_REPO:-Wanjohimoses26/Felicity}"
BASE="https://raw.githubusercontent.com/${REPO}/main/felicity"
APP_DIR="${FELICITY_APP_DIR:-$HOME/Applications}"
APP="$APP_DIR/Felicity.AppImage"
MARKER="$APP.version"

printf '[1/4] Checking for the newest published Felicity…\n'
command -v curl >/dev/null 2>&1 || { echo 'Please install curl, then try again.' >&2; exit 69; }
latest="$(curl -fsSL -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/$REPO/releases/latest" | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
[ -n "$latest" ] || { echo "Couldn't find a published release for $REPO. A draft release is not installable." >&2; exit 1; }
installed=""
[ -f "$MARKER" ] && installed="$(sed -n '1p' "$MARKER" | tr -d '[:space:]')"
if [ -n "$installed" ] && [ "$installed" = "$latest" ]; then
  printf 'Felicity %s is already installed. Nothing to update.\n' "$installed"
  exit 0
fi
if [ -n "$installed" ] && [ "$installed" != "unknown" ]; then
  old="${installed#v}"; new="${latest#v}"
  if [ "$old" = "$new" ]; then
    printf 'Felicity %s is already installed. Nothing to update.\n' "$installed"
    exit 0
  fi
fi
printf 'Installed: %s\nAvailable: %s\n' "${installed:-unknown}" "$latest"
printf '[2/4] Downloading the updater…\n'
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
curl -fsSL "$BASE/get.sh" -o "$tmp"
chmod +x "$tmp"
printf '[3/4] Installing Felicity %s…\n' "$latest"
FELICITY_REPO="$REPO" FELICITY_VERSION="$latest" "$tmp" --version "$latest" "$@"
printf '[4/4] Update complete\n'
