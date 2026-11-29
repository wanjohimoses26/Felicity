#!/usr/bin/env bash
# Felicity one-line installer for macOS and Linux.
#
#   curl -fsSL https://raw.githubusercontent.com/Wanjohimoses26/Felicity/main/felicity/get.sh | bash
#
# macOS: downloads the latest release's DMG for this Mac's chip, puts Felicity.app in /Applications (or
# ~/Applications when /Applications isn't writable) and opens it. Files curl downloads carry no Gatekeeper
# quarantine flag, so the unsigned build opens without the "damaged" warning.
# Linux (beta, x86_64): puts the AppImage in ~/Applications, adds a menu entry and starts it.
# Release assets are produced by this repository and use the Felicity name.
#
# Options:
#   --version <tag>   install that release (for example v0.2.0) instead of the latest
#   --no-open         install only, don't start Felicity
#   -h, --help        show this help
#
# Environment:
#   FELICITY_VERSION    same as --version
#   FELICITY_REPO     GitHub owner/repo to download from (default Wanjohimoses26/Felicity)
#   FELICITY_URL        exact file URL to install instead (file:// works; used for testing)
#   FELICITY_APP_DIR    folder to install into (default /Applications on macOS, ~/Applications on Linux)
#
# Written for bash 3.2 (stock macOS). The whole script lives in main(), called on the last line, so a
# download cut off halfway through runs nothing.

set -euo pipefail

say()  { printf '%s\n' "$*"; }
step() { printf '\n[%s/5] %s\n' "$1" "$2"; }
warn() { printf 'warning: %s\n' "$*" >&2; }
die()  { printf 'error: %s\n' "$1" >&2; exit "${2:-1}"; }
have() { command -v "$1" >/dev/null 2>&1; }

usage() { sed -n '2,21p' "${BASH_SOURCE[0]:-$0}" 2>/dev/null | sed 's/^# \{0,1\}//' || true; }

# Release asset names. Keep in step with the "Attach to a draft release" step in .github/workflows/release.yml.
asset_for() {
  case "$1" in
    Darwin-arm64) echo "Felicity-macos-arm64.dmg" ;;
    Darwin-x86_64) echo "Felicity-macos-x64.dmg" ;;
    Linux-x86_64) echo "Felicity-linux-x64.AppImage" ;;
    *) return 1 ;;
  esac
}

install_macos() {
  local file="$1" tmp="$2" open="$3" mnt app dest
  mnt="$tmp/mnt"
  mkdir -p "$mnt"
  hdiutil attach -nobrowse -readonly -noautoopen -mountpoint "$mnt" "$file" >/dev/null 2>&1 \
    || die "couldn't open the downloaded disk image."
  app=""
  for app in "$mnt"/*.app; do break; done
  if [ -z "$app" ] || [ ! -d "$app" ]; then
    hdiutil detach -quiet "$mnt" || true
    die "the disk image has no app inside."
  fi

  dest="${FELICITY_APP_DIR:-/Applications}"
  if [ -z "${FELICITY_APP_DIR:-}" ] && [ ! -w "$dest" ]; then
    dest="$HOME/Applications"
    mkdir -p "$dest"
    warn "/Applications isn't writable for this user, so Felicity goes in $dest."
  fi

  # Quit a running copy first so the new one replaces it cleanly.
  osascript -e 'tell application id "com.erictech.felicity" to quit' >/dev/null 2>&1 || true
  osascript -e 'tell application id "com.erictech.jarvis" to quit' >/dev/null 2>&1 || true
  # The menu bar app keeps running after that quit, so the old version would stay in memory: end it and its helpers
  # (the Node sidecar leads its own process group and outlives it otherwise), waiting up to 5 s.
  pkill -f '/(Felicity|Jarvis)\.app/Contents/MacOS/' >/dev/null 2>&1 || true
  for _ in 1 2 3 4 5; do pgrep -f '/(Felicity|Jarvis)\.app/Contents/MacOS/' >/dev/null 2>&1 || break; sleep 1; done

  step 4 "Putting Felicity on your Mac"
  say "-> installing to $dest/Felicity.app"
  rm -rf "$dest/Felicity.app"
  ditto "$app" "$dest/Felicity.app" || { hdiutil detach -quiet "$mnt" || true; die "couldn't copy Felicity.app to $dest."; }
  hdiutil detach -quiet "$mnt" || true
  # Belt and braces: curl sets no quarantine flag, but clear one if something else did.
  xattr -dr com.apple.quarantine "$dest/Felicity.app" 2>/dev/null || true

  if [ "$open" -eq 1 ]; then open "$dest/Felicity.app"; fi
  step 5 "All done"
  say "Felicity is installed in $dest/Felicity.app"
}

install_linux() {
  local file="$1" open="$2" repo="$3" dir bin apps
  dir="${FELICITY_APP_DIR:-$HOME/Applications}"
  mkdir -p "$dir"
  bin="$dir/Felicity.AppImage"
  apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  mkdir -p "$apps"

  pkill -f "$bin" >/dev/null 2>&1 || true
  step 4 "Putting Felicity on your computer"
  cp "$file" "$bin.new"
  chmod +x "$bin.new"
  mv -f "$bin.new" "$bin"
  printf '%s\n' "${FELICITY_VERSION:-unknown}" > "$bin.version"

  cat > "$apps/felicity.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Felicity
Comment=Your friendly AI computer assistant
Exec="$bin" %U
Terminal=false
Categories=Utility;
EOF

  mkdir -p "$HOME/.local/bin" "$HOME/.local/share"
  cat > "$HOME/.local/bin/felicity" <<EOF
#!/usr/bin/env bash
exec "$HOME/.local/share/felicity-command" "\$@"
EOF
  curl -fsSL "https://raw.githubusercontent.com/${repo}/main/felicity/felicity" -o "$HOME/.local/share/felicity-command"
  chmod +x "$HOME/.local/bin/felicity" "$HOME/.local/share/felicity-command"

  if ! ldconfig -p 2>/dev/null | grep -q 'libfuse\.so\.2'; then
    warn "Felicity may need FUSE 2 (libfuse2 / fuse-libs). If it doesn't start, install it with your package manager."
  fi

  if [ "$open" -eq 1 ]; then
    if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
      nohup "$bin" >/dev/null 2>&1 &
    else
      say "No desktop session found, so Felicity wasn't started. Start it from your app menu."
    fi
  fi
  step 5 "All done"
  say "Felicity is installed in $bin"
}

main() {
  local version="${FELICITY_VERSION:-}" open=1
  local repo="${FELICITY_REPO:-Wanjohimoses26/Felicity}"

  while [ $# -gt 0 ]; do
    case "$1" in
      --version) [ $# -ge 2 ] || die "--version needs a release tag, for example v0.2.0" 64; version="$2"; shift 2 ;;
      --version=*) version="${1#--version=}"; shift ;;
      --no-open) open=0; shift ;;
      -h|--help) usage; exit 0 ;;
      *) die "unknown option: $1 (try --help)" 64 ;;
    esac
  done

  if [ "$(id -u)" -eq 0 ]; then
    die "please don't run this as root (or with sudo). Run it as your normal user."
  fi
  have curl || die "curl is missing. Install it and run this again." 69

  local os arch
  os="$(uname -s)"
  arch="$(uname -m)"
  case "$arch" in aarch64) arch="arm64" ;; amd64) arch="x86_64" ;; esac
  # A shell running under Rosetta reports x86_64 on Apple silicon; install the native build anyway.
  if [ "$os" = Darwin ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = 1 ]; then arch="arm64"; fi

  local name
  name="$(asset_for "$os-$arch")" || die "there's no Felicity build for $os $arch yet. Builds exist for macOS (Apple silicon and Intel) and Linux x86_64; Windows uses get.ps1." 1
  if [ "$os" = Darwin ] && ! { have hdiutil && have ditto; }; then die "hdiutil and ditto are missing; is this really macOS?" 69; fi

  local url="${FELICITY_URL:-}"
  if [ -z "$url" ]; then
    if [ -z "$version" ]; then
      version="$(curl -fsSL -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/$repo/releases/latest" | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
      [ -n "$version" ] || die "couldn't find a published release of Felicity. A draft release isn't installable; check https://github.com/$repo/releases." 1
    fi
    url="https://github.com/$repo/releases/download/$version/$name"
  fi

  local tmp
  tmp="$(mktemp -d 2>/dev/null || mktemp -d -t felicity)"
  # shellcheck disable=SC2064
  trap "hdiutil detach -quiet '$tmp/mnt' >/dev/null 2>&1 || true; rm -rf '$tmp'" EXIT INT TERM

  step 1 "Checking your computer"
  say "$os $arch detected. No administrator password is needed."
  step 2 "Downloading Felicity"
  say "This can take a few minutes. You will see activity below."
  if ! curl -fL --retry 3 --progress-bar "$url" -o "$tmp/$name"; then
    if [ -z "${FELICITY_URL:-}" ] && [ -z "$version" ]; then
      die "couldn't download $name from the latest release of $repo. Either no release has been published yet (a draft release doesn't count), or the newest release has no build for this computer. Check https://github.com/$repo/releases, or install a specific one with --version <tag>." 1
    fi
    die "download failed: $url. Check your internet connection, or that the release and this file exist." 1
  fi

  step 3 "Checking the download"
  [ -s "$tmp/$name" ] || die "The download was empty. Please try again." 1
  say "Download looks good."
  if [ "$os" = Darwin ]; then install_macos "$tmp/$name" "$tmp" "$open"
  else install_linux "$tmp/$name" "$open" "$repo"
  fi
}

main "$@"
