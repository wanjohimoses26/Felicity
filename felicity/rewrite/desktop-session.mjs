import { execFile as nodeExecFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFile = promisify(nodeExecFile);

function present(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function tokens(value) {
  return String(value ?? '')
    .split(/[:;,\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Classify the desktop session without probing the user's machine.
 *
 * XDG_SESSION_TYPE is authoritative when it is explicitly x11 or wayland.
 * This matters on Plasma/X11 installations that expose a Wayland compatibility
 * display variable while the active session is still X11.
 */
export function detectDesktopSession(env = process.env) {
  const declared = String(env.XDG_SESSION_TYPE ?? '').trim().toLowerCase();
  const desktopTokens = new Set([
    ...tokens(env.XDG_CURRENT_DESKTOP),
    ...tokens(env.XDG_SESSION_DESKTOP),
  ]);
  const isKde = desktopTokens.has('kde')
    || desktopTokens.has('plasma')
    || desktopTokens.some((item) => item.startsWith('plasma'))
    || String(env.KDE_FULL_SESSION ?? '').toLowerCase() === 'true'
    || present(env.KDE_SESSION_VERSION);

  const x11 = declared === 'x11' || (declared !== 'wayland' && present(env.DISPLAY) && !present(env.WAYLAND_DISPLAY));
  const wayland = declared === 'wayland' || (!x11 && present(env.WAYLAND_DISPLAY));
  const type = x11 ? 'x11' : wayland ? 'wayland' : 'unknown';
  const display = x11 ? String(env.DISPLAY ?? '') : String(env.WAYLAND_DISPLAY ?? '');

  return {
    type,
    desktop: isKde ? 'kde-plasma' : (desktopTokens.values().next().value ?? 'unknown'),
    plasma: isKde,
    x11,
    wayland,
    plasmaX11: isKde && x11,
    display,
    canAppActivate: x11,
  };
}

function validWindowId(windowId) {
  return typeof windowId === 'string' && /^(?:0x[0-9a-f]+|[0-9]+)$/i.test(windowId.trim());
}

/**
 * Ask the X11 window manager to focus a window. No shell is used: arguments are
 * passed directly to wmctrl/xdotool, which prevents window IDs from becoming
 * command fragments. wmctrl is preferred because KWin handles its EWMH request
 * consistently; xdotool is a fallback for minimal X11 installations.
 */
export async function activateX11Window(windowId, {
  session = detectDesktopSession(),
  run = execFile,
  binaries = ['wmctrl', 'xdotool'],
} = {}) {
  if (!session.x11) {
    return { ok: false, code: 'not_x11', message: 'Window activation requires an X11 session.' };
  }
  if (!validWindowId(windowId)) {
    return { ok: false, code: 'bad_window_id', message: 'The desktop returned an invalid X11 window id.' };
  }

  const id = windowId.trim();
  const attempts = [];
  for (const binary of binaries) {
    const args = binary === 'wmctrl' ? ['-ia', id] : ['windowactivate', '--sync', id];
    try {
      await run(binary, args, { windowsHide: true });
      return { ok: true, backend: binary, windowId: id, attempts };
    } catch (error) {
      attempts.push({ binary, code: error?.code ?? 'failed' });
    }
  }
  return {
    ok: false,
    code: 'activation_unavailable',
    message: 'KDE could not activate the Felicity window. Install wmctrl or xdotool, then try again.',
    attempts,
  };
}

export function explainDesktopSession(session) {
  if (session.plasmaX11) return 'KDE Plasma on X11: Felicity can use native X11 focus activation and app-owned shortcuts when available.';
  if (session.plasma && session.wayland) return 'KDE Plasma on Wayland: Felicity uses desktop-managed shortcuts and portal-based screen access.';
  if (session.x11) return 'X11 desktop: Felicity can request focus through the window manager.';
  if (session.wayland) return 'Wayland desktop: Felicity cannot claim global shortcuts or inspect other apps directly.';
  return 'Unknown desktop session: Felicity will use safe fallback behavior.';
}
