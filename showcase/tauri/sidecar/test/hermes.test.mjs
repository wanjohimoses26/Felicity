import assert from 'node:assert/strict';
import { _test } from '../hermes.mjs';

assert.equal(_test.textFromContent('hello'), 'hello');
assert.equal(_test.textFromContent([{ type: 'text', text: 'one' }, { type: 'image', source: 'x' }, { type: 'input_text', text: ' two' }]), 'one two');
assert.equal(_test.textFromContent(null), '');
const command = _test.commandFor({ python: 'python-custom', hermesDir: '/srv/hermes' });
assert.deepEqual(command, { python: 'python-custom', cli: '/srv/hermes/cli.py' });
console.log('hermes bridge tests passed');
