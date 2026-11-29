# Felicity Linux fork

This fork changes the upstream Jarvis prototype into a Felicity-branded Linux-first build.

## Implemented in this build

- Felicity branding in the desktop package metadata, onboarding window, setup copy, panel preview, and Linux autostart entry.
- Default wake name changed to **Felicity**. The old name **Jarvis** remains accepted as a migration alias so existing installations do not break.
- A platform-secret-store-backed account vault in `showcase/tauri/sidecar/vault.mjs`.
- Google/Gemini account rotation metadata with deterministic account order, cooldowns after quota/rate/auth failures, disabled-account handling, and no plaintext key storage in the vault module.
- Gemini key resolution now checks the Felicity vault before the existing provider sign-in path.
- A friendlier Linux installer flow with visible numbered stages, progress output, plain-language messages, a Felicity desktop entry, and no administrator password requirement.
- A dedicated vault test covering three accounts, rotation, cooldowns, removal, and secret-name validation.

## Tests run

- `node test/vault.test.mjs`: passed.
- `npm test`: passed. This includes the existing sidecar unit and end-to-end mocks, safety checks, Linux tests, Live-mode fake transport tests, memory/store tests, and the new vault test.
- The test suite reports expected platform skips for Windows/macOS-only hands and Windows-only launch checks.

## Not yet claimed as hardware-tested

This sandbox does not have a real Linux microphone, speaker, Secret Service keyring, X11 desktop, Wayland compositor, or visible Tauri overlay. Therefore the following still need validation on a real Linux desktop:

- Wake-word accuracy and false positives in a real room.
- Gemini Live latency, interruption, microphone routing, and speaker playback.
- PipeWire/PulseAudio/ALSA device reconnect behavior.
- Wayland screenshot portals, XWayland overlay placement, click-through regions, and global shortcut bindings.
- GNOME Keyring/KWallet integration through `secret-tool`.
- AppImage/FUSE/media-framework behavior on the target distro.

## Safety defaults

Felicity keeps the inherited safety defaults: computer-changing actions are off initially, risky writes and commands require approval, and a wake word is not treated as authentication. Do not enable unattended actions or connect sensitive MCP services until the real desktop build has been reviewed and tested.
