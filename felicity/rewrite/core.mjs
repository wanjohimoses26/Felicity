import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROTOCOL = 1;

export function socketPath(dataDir = path.join(os.homedir(), '.local', 'share', 'felicity')) {
  return path.join(dataDir, 'core.sock');
}

export function createCore({ dataDir, token = crypto.randomBytes(32).toString('hex'), clock = () => Date.now() } = {}) {
  const root = dataDir ?? path.join(os.homedir(), '.local', 'share', 'felicity');
  const sock = socketPath(root);
  const sessions = new Set();
  let server;

  function envelope(id, ok, body) {
    return JSON.stringify({ protocol: PROTOCOL, id, ok, ...body }) + '\n';
  }

  function reply(conn, request, ok, body) {
    conn.write(envelope(request?.id ?? null, ok, body));
  }

  function handle(conn, request) {
    if (!request || request.protocol !== PROTOCOL || typeof request.id !== 'string') {
      reply(conn, request, false, { error: { code: 'bad_request', message: 'This request is not a valid Felicity message.' } });
      return;
    }
    if (request.type === 'hello') {
      const presented = Buffer.from(String(request.token ?? ''));
      const expected = Buffer.from(token);
      const validToken = presented.length === expected.length && crypto.timingSafeEqual(presented, expected);
      if (!validToken) {
        reply(conn, request, false, { error: { code: 'unauthorized', message: 'The local session token is not valid.' } });
        conn.end();
        return;
      }
      sessions.add(conn);
      reply(conn, request, true, { type: 'ready', capabilities: ['health', 'conversation'] });
      return;
    }
    if (!sessions.has(conn)) {
      reply(conn, request, false, { error: { code: 'unauthorized', message: 'Authenticate with hello before sending commands.' } });
      return;
    }
    if (request.type === 'health') {
      reply(conn, request, true, { type: 'health', state: 'ready', at: clock() });
      return;
    }
    if (request.type === 'conversation.start') {
      reply(conn, request, true, { type: 'conversation.started', conversationId: crypto.randomUUID() });
      return;
    }
    reply(conn, request, false, { error: { code: 'unknown_command', message: `Unsupported command: ${request.type}` } });
  }

  function start() {
    fs.mkdirSync(root, { recursive: true, mode: 0o700 });
    try { fs.unlinkSync(sock); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    server = net.createServer((conn) => {
      let pending = '';
      conn.setEncoding('utf8');
      conn.on('data', (chunk) => {
        pending += chunk;
        let cut;
        while ((cut = pending.indexOf('\n')) >= 0) {
          const line = pending.slice(0, cut);
          pending = pending.slice(cut + 1);
          try { handle(conn, JSON.parse(line)); }
          catch { reply(conn, null, false, { error: { code: 'bad_json', message: 'The message was not valid JSON.' } }); }
        }
      });
      conn.on('close', () => sessions.delete(conn));
    });
    server.listen(sock);
    fs.chmodSync(sock, 0o600);
    return { socket: sock, token, close };
  }

  function close() {
    for (const conn of sessions) conn.destroy();
    if (server) server.close();
    try { fs.unlinkSync(sock); } catch {}
  }

  return { start, close, socket: sock, token };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dataDir = process.env.FELICITY_DATA_DIR;
  const core = createCore({ dataDir });
  const running = core.start();
  process.stdout.write(JSON.stringify({ type: 'ready', socket: running.socket, token: running.token }) + '\n');
  const stop = () => { core.close(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
