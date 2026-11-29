import assert from 'node:assert/strict';
import { createVault, vaultSecretName } from '../vault.mjs';

const saved = new Map();
const secrets = {
  async get(k) { return saved.get(k) ?? null; },
  async set(k, v) { saved.set(k, v); },
  async delete(k) { saved.delete(k); },
};
let t = 1000;
const v = createVault({ secrets, clock: () => t, cooldownMs: 100 });
assert.equal(vaultSecretName('gemini', 'work_1'), 'felicity-gemini-work_1');
assert.throws(() => vaultSecretName('gemini', '../bad'));
await v.add({ id: 'personal', label: 'Personal Google', key: 'k1' });
await v.add({ id: 'work', label: 'Work Google', key: 'k2' });
await v.add({ id: 'backup', label: 'Backup Google', key: 'k3' });
assert.equal((await v.key()).key, 'k1');
v.report('gemini', 'personal', 'quota exceeded');
assert.equal((await v.key()).account.id, 'work');
v.report('gemini', 'work', 'rate limit');
assert.equal((await v.key()).account.id, 'backup');
t += 101;
assert.equal((await v.key()).account.id, 'personal');
v.clearFailure('gemini', 'personal');
await v.remove('gemini', 'work');
assert.equal(v.accounts().some((a) => a.id === 'work'), false);
assert.equal(saved.has('felicity-gemini-work'), false);
console.log('vault tests: passed');
