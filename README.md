# Felicity

Felicity is a friendly Linux-first AI computer assistant. Talk to it naturally, let it see your screen when you ask, and use voice, memory, computer tools, routines, and local notes from one desktop companion.

The full source is in [`felicity/`](felicity/). This repository keeps the existing `CNAME` file for the personal site.

## Install on Linux

Supported first: 64-bit Linux desktops. Open a terminal and paste this one line:

```bash
curl -fsSL https://raw.githubusercontent.com/Wanjohimoses26/Felicity/main/felicity/get.sh | bash
```

The installer shows numbered progress steps, installs to `~/Applications/Felicity.AppImage`, adds Felicity to your app menu, and starts it when a desktop session is available. It does not need `sudo`.

### Talking on Linux

On an X11 desktop, hold **Ctrl+Alt** while speaking, then release the keys to send. On Wayland, bind your desktop keyboard shortcut to `~/Applications/Felicity.AppImage --talk`; each press starts or sends a voice turn. You can also run `felicity talk`. If voice is not enabled, choose **Voice + text** in the setup guide and select Gemini or VoiceStudio.

If your system says that AppImages need FUSE 2, install the package named `libfuse2` on Ubuntu/Debian, or the equivalent `fuse-libs` package on Fedora-based systems.

## Update

After installation, update to the newest release with:

```bash
curl -fsSL https://raw.githubusercontent.com/Wanjohimoses26/Felicity/main/felicity/update.sh | bash
```

You can also use the local command when it is available:

```bash
felicity update
```

The update command downloads the newest release, replaces Felicity safely, refreshes the desktop entry, and starts the new version. It does not use administrator privileges.

## Friendly setup tutorial

When Felicity opens for the first time, it walks through the microphone, voice model, AI connection, spoken replies, wake word, permissions, and memory folder one step at a time. The tutorial uses plain language and shows progress while downloads are happening.

You may skip the tutorial and come back later:

```bash
felicity tutorial --skip
```

Or start it again whenever you like:

```bash
felicity tutorial
```

## Useful commands

```bash
felicity start       # start Felicity
felicity update      # install the newest release
felicity tutorial    # open the guided setup
felicity tutorial --skip
felicity doctor      # check Linux desktop requirements
felicity help
```

## Security defaults

Felicity starts with computer-changing actions turned off. Wake words are triggers, not authentication. Dangerous actions still require approval. API keys belong in the operating system keyring; do not paste a personal password, OAuth token, or production key into a terminal command.

The project includes a Google/Gemini account vault that can rotate between multiple named keys after quota or rate-limit failures. Real microphone, speaker, Wayland overlay, and keyring behavior still needs validation on the target Linux desktop.

## Development

```bash
cd felicity/showcase/tauri/sidecar
npm ci
npm test
npm run build
```

The full implementation notes and hardware-test boundaries are in [`felicity/FELICITY_STATUS.md`](felicity/FELICITY_STATUS.md).
Maintainers can publish a release by following [`felicity/RELEASE.md`](felicity/RELEASE.md).

## License

Felicity retains the upstream project’s AGPL-3.0 license and third-party notices. See [`felicity/LICENSE`](felicity/LICENSE).
