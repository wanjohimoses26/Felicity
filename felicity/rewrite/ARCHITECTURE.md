# Felicity architecture contract

## Runtime layers

### Native shell

A small Rust/Tauri shell owns the tray/application lifecycle, single-instance forwarding, X11/Wayland session facts, window placement, desktop integration, and explicit capability checks. It does not own provider logic or raw credentials.

### Local control service

A separately testable local service owns conversation orchestration, provider routing, memory, task state, voice session state, and tool authorization. The shell and UI communicate with it through a versioned local protocol using structured messages.

### UI

The UI is a new implementation with a stable state model rather than DOM-driven side effects. It exposes setup progress, current capability state, active model/account, microphone status, shortcut instructions, and permission explanations in plain language.

### Capability adapters

Adapters are isolated behind interfaces:

- `DesktopSession`: X11, Wayland, and KDE Plasma behavior.
- `ScreenReader`: X11 capture or the Freedesktop screenshot portal.
- `InputController`: permissioned pointer/keyboard operations.
- `VoiceEngine`: microphone capture, speech recognition, speech synthesis, interruption, and wake-name detection.
- `ProviderGateway`: Gemini/Google accounts, KiloCode Classic, and future providers.
- `SecretVault`: OS keyring when available, encrypted local fallback only after explicit setup.

## Security rules

Raw API keys never cross into browser/UI state. Tool calls are typed, logged, cancellable, and denied by default. A model can propose an action, but the policy layer decides whether it is allowed. Destructive or external actions require a visible confirmation unless the user has explicitly enabled a narrowly scoped automation policy.

## Linux rules

Session detection first honors an explicit `XDG_SESSION_TYPE`; a compatibility `WAYLAND_DISPLAY` variable cannot turn an X11 Plasma session into Wayland. X11 supports app-owned global shortcuts where registration succeeds. Wayland and Plasma Wayland expose copyable desktop shortcut commands and validate the command before showing it. KDE Plasma/X11 gets dedicated integration tests for focus, tray activation, scaling, shortcut conflicts, and panel persistence.

## Provider routing

Each provider account has a stable name, secret reference, health state, cooldown, last failure class, and usage metadata. Rotation is deterministic and avoids an account until its cooldown expires. Configuration errors are never classified as quota exhaustion. KiloCode Classic has separate reasoning and vision model selections; image turns are routed only through the selected vision model.

## Acceptance gates

A milestone is not complete until it has unit tests, protocol tests, Linux session tests, failure-path tests, and a user-facing diagnostic path. Release assets are blocked until the clean-room build—not the legacy reference tree—produces and smoke-tests the AppImage, Debian package, and RPM.
