import assert from 'node:assert/strict';
import { KILO_BASE_URL, KILO_FREE_MODEL, chooseKiloModels, fetchKiloModels, kiloModelForTurn, kiloRequest, normalizeKiloModels } from '../kilocode.mjs';

const body = { data: [
  { id: KILO_FREE_MODEL, name: 'Auto Free', pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text', 'image'] } },
  { id: 'google/gemma-4-26b-a4b-it:free', pricing: { prompt: '0', completion: '0' } },
  { id: 'provider/paid-reasoner', pricing: { prompt: '1', completion: '2' } },
  { id: 'provider/free-vision', free: true, capabilities: { vision: true } },
] };
const models = normalizeKiloModels(body);
assert.equal(models.length, 4);
assert.ok(models.find((m) => m.id === KILO_FREE_MODEL).vision);
assert.ok(models.find((m) => m.id === 'google/gemma-4-26b-a4b-it:free').free);
const picked = chooseKiloModels(models);
assert.equal(picked.reasoning, KILO_FREE_MODEL);
assert.equal(picked.vision, KILO_FREE_MODEL);
assert.ok(picked.models.every((m) => m.free), 'free models are preferred when available');
assert.equal(kiloModelForTurn({ hasImage: false, reasoning: 'r', vision: 'v' }), 'r');
assert.equal(kiloModelForTurn({ hasImage: true, reasoning: 'r', vision: 'v' }), 'v');

let requested;
const fakeFetch = async (url, init = {}) => { requested = { url, init }; return { ok: true, json: async () => body }; };
assert.equal((await fetchKiloModels({ fetchImpl: fakeFetch })).length, 4);
assert.equal(requested.url, `${KILO_BASE_URL}/models`);
const response = await kiloRequest({ apiKey: 'secret', model: KILO_FREE_MODEL, messages: [{ role: 'user', content: 'hello' }], fetchImpl: fakeFetch });
assert.ok(response.ok);
assert.equal(requested.url, `${KILO_BASE_URL}/chat/completions`);
assert.equal(JSON.parse(requested.init.body).model, KILO_FREE_MODEL);
assert.equal(requested.init.headers.authorization, 'Bearer secret');
console.log('kilocode tests: passed');
