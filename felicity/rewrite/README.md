# Felicity clean-room rewrite

This directory is the new Felicity implementation. It is intentionally separate from the legacy reference tree in `showcase/`.

The legacy tree is used only to understand user-visible behavior, requirements, and regression scenarios. No source file, function body, UI component, stylesheet, or implementation detail is copied into this rewrite.

## Product boundary

Felicity is a Linux-first desktop assistant with a native shell, a local control service, a friendly UI, voice conversation, wake-name activation, safe computer control, provider routing, credential storage, and visible installation/update flows.

The rewrite must remain usable when any optional provider, microphone, screen portal, or desktop shortcut facility is unavailable. Every unavailable capability must produce a plain-language explanation and a working fallback.

## Initial implementation rules

- New modules use new names and new interfaces; no legacy imports are allowed.
- The reference implementation is not part of the new runtime or release bundle.
- Provider credentials are kept behind one vault interface; UI code never reads raw secrets.
- Computer control is capability-based and permissioned. No hidden shell execution is permitted.
- Linux session detection is explicit: X11 and Wayland are separate capability profiles, with Plasma/KDE tested independently.
- All user-visible commands and product strings say `felicity`, never `jarvis`.

## Milestones

1. Native Linux shell and single-instance command router.
2. Local service protocol, health/diagnostics, and structured event log.
3. Friendly onboarding and panel UI with capability status.
4. Vault, provider accounts, Google/Gemini rotation, and KiloCode Classic model selection.
5. Voice input/output, wake-name activation, and interruption handling.
6. Permissioned computer-control tools and X11/Wayland/Plasma adapters.
7. Packaging, update channel, uninstall/purge behavior, and release validation.

The release workflow must not build this directory until the clean-room milestones and acceptance tests are complete.
