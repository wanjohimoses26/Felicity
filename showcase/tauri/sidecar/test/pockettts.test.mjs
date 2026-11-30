import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PocketTTSVoice, _test, pocketTtsProvider } from '../pockettts.mjs';

assert.throws(() => _test.localUrl('https://example.com'), /localhost/);
assert.equal(_test.localUrl('http://localhost:8000').hostname, 'localhost');

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'pockettts-'));
const sample = path.join(tmp, 'voice.wav');
await fs.writeFile(sample, Buffer.from('RIFF-local-sample'));
const pcm = Buffer.from([1, 0, 2, 0, 3, 0, 4, 0]);
const wav = Buffer.alloc(44 + pcm.length);
 wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVE', 8); wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(24000, 24); wav.writeUInt32LE(48000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(pcm.length, 40); pcm.copy(wav, 44);
assert.equal(_test.wavDataOffset(new Uint8Array(wav)), 44);

const originalFetch = globalThis.fetch;
let request;
globalThis.fetch = async (_url, options) => {
  request = options;
  const stream = new ReadableStream({ start(controller) { controller.enqueue(wav.subarray(0, 20)); controller.enqueue(wav.subarray(20)); controller.close(); } });
  return new Response(stream, { status: 200, headers: { 'content-type': 'audio/wav' } });
};
const got = [];
const voice = new PocketTTSVoice({ endpoint: 'http://127.0.0.1:8000', voice: sample, onAudio: (chunk, rate) => got.push({ chunk, rate }), onEnd: () => got.push('end'), onError: (e) => { throw e; } });
voice.open(); voice.say('hello'); voice.end();
await new Promise((resolve) => setTimeout(resolve, 25));
const entries = [...request.body.entries()];
assert.equal(entries.find(([key]) => key === 'text')[1], 'hello');
assert.equal(entries.find(([key]) => key === 'voice_wav')[0], 'voice_wav');
assert.deepEqual(Buffer.concat(got.filter((x) => x !== 'end').map((x) => x.chunk)), pcm);
assert.equal(got.find((x) => x !== 'end')?.rate, 24000);
assert.equal(got.at(-1), 'end');

let aborted = false;
globalThis.fetch = async (_url, { signal }) => {
  signal.addEventListener('abort', () => { aborted = true; });
  return new Promise(() => {});
};
const cancelled = new PocketTTSVoice({ endpoint: 'http://127.0.0.1:8000', onError: () => {} });
cancelled.open(); cancelled.say('stop me'); cancelled.abort();
await new Promise((resolve) => setTimeout(resolve, 5));
assert.equal(aborted, true);

const provider = pocketTtsProvider({ endpoint: () => 'http://localhost:8000' });
assert.equal((await provider.account()).ok, true);
assert.equal(provider.id, 'pockettts');

globalThis.fetch = originalFetch;
await fs.rm(tmp, { recursive: true, force: true });
console.log('pockettts tests passed');
