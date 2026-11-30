# Hermes and Pocket TTS integration

This replacement is built from the upstream EricTechPro Jarvis source. It does not contain code from the previous Felicity checkout. Jarvis remains the Tauri desktop shell, panel, onboarding flow, safety layer, computer-use tools, and native provider path. Hermes Agent is integrated as an optional local agent engine through its documented `--format stream-json` one-shot interface.

## Enable Hermes

Install Hermes using its official installer or a source checkout. The desktop bridge expects `cli.py` in `~/.hermes-agent` by default. For a source checkout, set the directory before launching the application:

```bash
export HERMES_AGENT_DIR="$HOME/src/hermes-agent"
```

In the desktop panel, open **Model → Agent engine** and choose **Hermes**. Hermes keeps its own provider, model, credentials, skills, memory, and tool configuration. The bridge starts one local Hermes turn for each desktop request and translates Hermes text/tool/result events into Jarvis's existing streaming UI and speech pipeline. Choose **Jarvis** to use the native upstream provider path.

Hermes can also be configured directly before launching the desktop app:

```bash
hermes setup
hermes model
hermes tools
```

The bridge uses the `terminal,web` toolsets by default. The persisted configuration keys are `engine`, `hermesDir`, `hermesPython`, `hermesModel`, `hermesProvider`, and `hermesToolsets`.

## Pocket TTS

Pocket TTS is a separate local service and a real Jarvis speaking provider. Install and start it using Kyutai's official instructions, for example:

```bash
uvx pocket-tts serve
```

In **Speaking**, choose **Pocket TTS**, set its localhost URL, and enter a local WAV path under **Voice sample**. Voice samples stay on the local computer and are uploaded only to the configured localhost Pocket TTS service for that request; they are never sent to Fish Audio or Gemini. Jarvis posts the text and sample as multipart form data to `POST /tts`, buffers fragmented WAV headers, strips the WAV container, and passes streamed PCM16 audio into the existing speech sink. If the local service is unavailable, the reply remains text and the other providers are not silently used.

## Setup name

The onboarding welcome step includes **My name**. Press Enter after entering a name, and the value is saved in Jarvis's data configuration. It is reused in the window, panel, onboarding text, prompts, wake-word messages, and runtime status. The General settings page provides the same field later.

## Linux build

Install the Tauri Linux prerequisites, Rust, Node.js 22 or newer, and the system audio/development packages required by Tauri and the voice helper. Then run:

```bash
cd showcase/tauri/sidecar
npm ci
npm test
cd ..
./build.sh
```

The Linux build script produces the configured AppImage, deb, and rpm bundles when the corresponding packaging tools and libraries are available. To build only a development binary, run `./build.sh dev`.

## Boundary and licensing

Hermes is used as an external runtime boundary rather than copied into this repository. The desktop bridge is new integration code in `showcase/tauri/sidecar/hermes.mjs`. Jarvis's upstream AGPL-3.0 obligations remain applicable to this derivative desktop application. Hermes and Pocket TTS retain their separate MIT notices; see `THIRD_PARTY_NOTICES.md`.

Sources: [Hermes Agent](https://github.com/NousResearch/hermes-agent), [Hermes streaming TTS documentation](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/developer-guide/streaming-tts.md), and [Pocket TTS](https://github.com/kyutai-labs/pocket-tts).
