import fs from 'node:fs/promises';

const DEFAULT_ENDPOINT = 'http://127.0.0.1:8000';
const DEFAULT_RATE = 24_000;

function localUrl(value) {
  const url = new URL(value || DEFAULT_ENDPOINT);
  if (!['127.0.0.1', 'localhost', '::1'].includes(url.hostname)) throw new Error('Pocket TTS endpoint must be localhost.');
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Pocket TTS endpoint must use HTTP or HTTPS.');
  return url;
}

function wavDataOffset(bytes) {
  if (bytes.length < 12 || String.fromCharCode(...bytes.slice(0, 4)) !== 'RIFF' || String.fromCharCode(...bytes.slice(8, 12)) !== 'WAVE') return 0;
  let p = 12;
  while (p + 8 <= bytes.length) {
    const size = new DataView(bytes.buffer, bytes.byteOffset + p + 4, 4).getUint32(0, true);
    if (p + 8 + size > bytes.length) return null;
    if (String.fromCharCode(...bytes.slice(p, p + 4)) === 'data') return p + 8;
    p += 8 + size + (size & 1);
  }
  return null;
}

export class PocketTTSVoice {
  constructor({ endpoint = DEFAULT_ENDPOINT, voice = '', onAudio, onEnd, onError }) {
    this.endpoint = endpoint;
    this.voice = voice || '';
    this.onAudio = onAudio;
    this.onEnd = onEnd;
    this.onError = onError;
    this.controller = null;
    this.queue = [];
    this.running = false;
    this.ended = false;
    this.aborted = false;
  }

  open() { this.aborted = false; this.ended = false; return this; }
  say(text) {
    if (!this.aborted && this.state !== 'done' && String(text || '').trim()) {
      this.queue.push(String(text).trim());
      void this.pump();
    }
  }
  end() { this.ended = true; void this.pump(); }
  abort() {
    this.aborted = true;
    this.queue = [];
    this.controller?.abort();
    this.controller = null;
    this.state = 'done';
  }

  async pump() {
    if (this.running || this.aborted) return;
    const text = this.queue.shift();
    if (!text) { if (this.ended) { this.state = 'done'; this.onEnd?.(); } return; }
    this.running = true;
    try { await this.speakOne(text); }
    catch (error) { if (!this.aborted) { error.reason ??= error.name === 'AbortError' ? 'aborted' : 'offline'; error.heard ??= false; this.onError?.(error); } }
    finally { this.running = false; if (!this.aborted) void this.pump(); }
  }

  async speakOne(text) {
    const endpoint = localUrl(this.endpoint);
    const form = new FormData();
    form.append('text', text);
    if (this.voice) {
      if (/^https?:\/\//.test(this.voice) || this.voice.startsWith('hf://') || /^[a-z][a-z0-9_]+$/i.test(this.voice)) form.append('voice_url', this.voice);
      else form.append('voice_wav', new Blob([await fs.readFile(this.voice)]), this.voice.split(/[\\/]/).pop());
    }
    this.controller = new AbortController();
    const response = await fetch(new URL('/tts', endpoint), { method: 'POST', body: form, signal: this.controller.signal });
    if (!response.ok) throw Object.assign(new Error(`Pocket TTS HTTP ${response.status}`), { reason: response.status >= 500 ? 'server' : 'request' });
    if (!response.body) throw Object.assign(new Error('Pocket TTS returned no audio stream.'), { reason: 'empty' });
    const reader = response.body.getReader();
    let pending = new Uint8Array(0), offset = null, rate = DEFAULT_RATE, heard = false;
    while (!this.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.length) continue;
      const merged = new Uint8Array(pending.length + value.length); merged.set(pending); merged.set(value, pending.length); pending = merged;
      if (offset === null) {
        offset = wavDataOffset(pending);
        if (offset === null) continue;
        if (offset === 0) offset = 0;
        if (offset > 0 && pending.length >= 28) rate = new DataView(pending.buffer, pending.byteOffset + 24, 4).getUint32(0, true) || DEFAULT_RATE;
      }
      if (offset > 0) { const pcm = pending.slice(offset); pending = new Uint8Array(0); offset = 0; if (pcm.length) { heard = true; this.onAudio?.(Buffer.from(pcm), rate); } }
      else if (pending.length) { heard = true; this.onAudio?.(Buffer.from(pending), rate); pending = new Uint8Array(0); }
    }
    this.controller = null;
    if (!this.aborted && !heard) throw Object.assign(new Error('Pocket TTS returned an empty audio stream.'), { reason: 'empty', heard: false });
  }
}

export function pocketTtsProvider({ endpoint = DEFAULT_ENDPOINT } = {}) {
  return {
    id: 'pockettts', name: 'Pocket TTS', local: true, rate: DEFAULT_RATE, models: ['local'], defaultVoice: '',
    account: async () => ({ ok: true, credit: null }),
    Voice: class ConfiguredPocketTTSVoice extends PocketTTSVoice { constructor(opts) { super({ ...opts, endpoint: typeof endpoint === 'function' ? endpoint() : endpoint }); } },
  };
}

export const _test = { localUrl, wavDataOffset };
