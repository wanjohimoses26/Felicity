#!/usr/bin/env bash
# Felicity updater. Safe to run directly or through:
# curl -fsSL https://raw.githubusercontent.com/Wanjohimoses26/Wanjohimoses26.github.io/main/felicity/update.sh | bash
set -euo pipefail
REPO="${FELICITY_REPO:-Wanjohimoses26/Wanjohimoses26.github.io}"
BASE="https://raw.githubusercontent.com/${REPO}/main/felicity"
printf '[1/3] Checking for the newest Felicity…\n'
command -v curl >/dev/null 2>&1 || { echo 'Please install curl, then try again.' >&2; exit 69; }
printf '[2/3] Downloading the updater…\n'
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
curl -fsSL "$BASE/get.sh" -o "$tmp"
chmod +x "$tmp"
printf '[3/3] Installing the newest Felicity…\n'
FELICITY_REPO="$REPO" "$tmp" "$@"
