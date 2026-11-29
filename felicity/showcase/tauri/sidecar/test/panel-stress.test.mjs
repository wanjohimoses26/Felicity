import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const panel = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../panel/panel.js'), 'utf8');
const selectLines = panel.split('\n').filter((line) => line.includes("el('select'") || line.includes('modelSelect('));
assert.ok(selectLines.length >= 7, 'expected the Model, Speaking and Listening selectors to exist');
assert.ok(selectLines.every((line) => !/act\([^\n]*,\s*true\)/.test(line)), 'a dropdown handler must never hide the panel before dispatch');
assert.ok(!/change:\s*\([^)]*\)\s*=>\s*hide\(/.test(panel), 'a select change must not call panel_hide');
assert.match(panel, /const act = \(id, away = false\).*if \(away\) hide\(\)/s);
console.log(`panel dropdown stress guard: passed (${selectLines.length} selector declarations)`);
