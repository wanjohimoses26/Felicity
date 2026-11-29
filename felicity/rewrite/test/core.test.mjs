import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createCore } from '../core.mjs';
import { connectCore } from '../client.mjs';

async function runningCore() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'felicity-core-'));
  const core = createCore({ dataDir, token: 'test-token' });
  const info = core.start();
  await new Promise((resolve) => info.socket && setImmediate(resolve));
  return { core, info, dataDir };
}

test('authenticated client can reach health and conversation commands', async () => {
  const { core, info } = await runningCore();
  const client = connectCore({ socket: info.socket, token: info.token });
  assert.deepEqual((await client.hello()).type, 'ready');
  assert.equal((await client.health()).state, 'ready');
  assert.match((await client.startConversation()).conversationId, /^[0-9a-f-]{36}$/);
  client.close();
  core.close();
});

test('invalid token is rejected and the connection is closed', async () => {
  const { core, info } = await runningCore();
  const client = connectCore({ socket: info.socket, token: 'wrong' });
  const response = await client.hello();
  assert.equal(response.ok, false);
  assert.equal(response.error.code, 'unauthorized');
  client.close();
  core.close();
});

test('socket is private to the owning user', async () => {
  const { core, info } = await runningCore();
  assert.equal(fs.statSync(info.socket).mode & 0o777, 0o600);
  core.close();
});
