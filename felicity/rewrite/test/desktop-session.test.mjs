import assert from 'node:assert/strict';
import test from 'node:test';
import { activateX11Window, detectDesktopSession, explainDesktopSession } from '../desktop-session.mjs';

test('recognizes KDE Plasma X11 even when a compatibility Wayland display exists', () => {
  const session = detectDesktopSession({
    XDG_SESSION_TYPE: 'x11',
    XDG_CURRENT_DESKTOP: 'KDE',
    KDE_FULL_SESSION: 'true',
    DISPLAY: ':0',
    WAYLAND_DISPLAY: 'wayland-0',
  });
  assert.equal(session.type, 'x11');
  assert.equal(session.desktop, 'kde-plasma');
  assert.equal(session.plasmaX11, true);
  assert.equal(session.canAppActivate, true);
  assert.match(explainDesktopSession(session), /native X11 focus activation/);
});

test('recognizes Plasma Wayland when the session type is explicit', () => {
  const session = detectDesktopSession({
    XDG_SESSION_TYPE: 'wayland',
    XDG_CURRENT_DESKTOP: 'plasma',
    DISPLAY: ':0',
    WAYLAND_DISPLAY: 'wayland-0',
  });
  assert.equal(session.type, 'wayland');
  assert.equal(session.plasma, true);
  assert.equal(session.plasmaX11, false);
  assert.equal(session.canAppActivate, false);
});

test('activates a Plasma X11 window with wmctrl', async () => {
  const calls = [];
  const result = await activateX11Window('0x2a00007', {
    session: { x11: true },
    run: async (...args) => { calls.push(args); },
  });
  assert.deepEqual(result, { ok: true, backend: 'wmctrl', windowId: '0x2a00007', attempts: [] });
  assert.deepEqual(calls, [['wmctrl', ['-ia', '0x2a00007'], { windowsHide: true }]]);
});

test('falls back to xdotool when wmctrl is unavailable', async () => {
  const calls = [];
  const result = await activateX11Window('42', {
    session: { x11: true },
    run: async (binary, args, options) => {
      calls.push([binary, args, options]);
      if (binary === 'wmctrl') throw Object.assign(new Error('missing'), { code: 'ENOENT' });
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.backend, 'xdotool');
  assert.deepEqual(calls[1], ['xdotool', ['windowactivate', '--sync', '42'], { windowsHide: true }]);
});

test('does not run commands for Wayland or invalid window ids', async () => {
  let called = false;
  const run = async () => { called = true; };
  assert.equal((await activateX11Window('42', { session: { x11: false }, run })).code, 'not_x11');
  assert.equal((await activateX11Window('$(id)', { session: { x11: true }, run })).code, 'bad_window_id');
  assert.equal(called, false);
});
