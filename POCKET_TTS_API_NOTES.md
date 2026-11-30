# Pocket TTS API notes

Verified against the official Kyutai documentation and web client on 2026-11-30.

- Server: `uvx pocket-tts serve`, default `http://localhost:8000`.
- HTTP endpoint: `POST /tts`.
- Request: multipart form data with required `text`; optional `voice_url` for a built-in/HTTP/Hugging Face voice; optional uploaded `voice_wav` for local voice cloning. The uploaded audio takes precedence over `voice_url`.
- Response: streamed WAV audio body. The official web client reads `response.body` incrementally and also supports the complete WAV blob.
- Python API: `TTSModel.get_state_for_audio_prompt()` accepts local WAV or `.safetensors`; `generate_audio_stream()` yields audio tensors; `export_model_state()` writes a reusable `.safetensors` embedding.
- The desktop integration must keep voice samples local and must not send them to hosted providers.

Sources:
- https://github.com/kyutai-labs/pocket-tts/blob/main/docs/CLI%20Commands/serve.md
- https://github.com/kyutai-labs/pocket-tts/blob/main/docs/API%20Reference/python-api.md
- https://github.com/kyutai-labs/pocket-tts/blob/main/pocket_tts/static/index.html
