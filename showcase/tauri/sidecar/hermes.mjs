import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_TIMEOUT_MS = 120_000;

function textFromContent(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((p) => p && typeof p === 'object' && (p.type === 'text' || p.type === 'input_text'))
    .map((p) => String(p.text ?? '')).join('');
}

function commandFor({ python = process.env.HERMES_PYTHON || 'python3', hermesDir = process.env.HERMES_AGENT_DIR || path.join(os.homedir(), '.hermes-agent') } = {}) {
  const cli = path.join(hermesDir, 'cli.py');
  return { python, cli };
}

export function hermesAvailable(options = {}) {
  const { cli } = commandFor(options);
  return { ok: true, python: options.python || process.env.HERMES_PYTHON || 'python3', cli };
}

class HermesStream {
  constructor(task) {
    this.task = task;
    this.queue = [];
    this.waiters = [];
    this.done = false;
    this.error = null;
    this.promise = this.run();
  }

  push(value) {
    const waiter = this.waiters.shift();
    if (waiter) waiter({ value, done: false });
    else this.queue.push(value);
  }

  finish(error = null) {
    this.error = error;
    this.done = true;
    while (this.waiters.length) {
      const waiter = this.waiters.shift();
      if (error) waiter(Promise.reject(error));
      else waiter({ value: undefined, done: true });
    }
  }

  async run() {
    try { await this.task(this); }
    catch (error) { this.finish(error); throw error; }
    this.finish();
  }

  async next() {
    if (this.queue.length) return { value: this.queue.shift(), done: false };
    if (this.error) throw this.error;
    if (this.done) return { value: undefined, done: true };
    return new Promise((resolve) => this.waiters.push(resolve));
  }

  [Symbol.asyncIterator]() { return this; }
  then(resolve, reject) { return this.promise.then(resolve, reject); }
}

export function createHermesAgent({ cwd, signal, python, hermesDir, model, provider, toolsets = 'terminal,web', timeoutMs = DEFAULT_TIMEOUT_MS, env = {} } = {}) {
  const base = commandFor({ python, hermesDir });
  const inherited = { ...process.env, ...env };
  return {
    engine: 'hermes',
    model: model || '',
    provider: provider || '',
    async warm() {},
    prompt(content) {
      const input = textFromContent(content);
      return new HermesStream(async (stream) => {
        const args = [base.cli, '-Q', '-q', input, '--format', 'stream-json', '--toolsets', toolsets];
        if (model) args.push('--model', model);
        if (provider) args.push('--provider', provider);
        const child = spawn(base.python, args, { cwd, env: inherited, stdio: ['ignore', 'pipe', 'pipe'] });
        let stderr = '';
        let buffer = '';
        let timer = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
        const stop = () => { clearTimeout(timer); if (!child.killed) child.kill('SIGTERM'); };
        signal?.addEventListener('abort', stop, { once: true });
        const fail = (message) => stream.push({ type: 'error', error: new Error(message) });
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', (chunk) => { stderr += chunk; });
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', (chunk) => {
          buffer += chunk;
          for (;;) {
            const i = buffer.indexOf('\n');
            if (i < 0) break;
            const line = buffer.slice(0, i).trim(); buffer = buffer.slice(i + 1);
            if (!line) continue;
            let event;
            try { event = JSON.parse(line); } catch { continue; }
            if (event.type === 'text') stream.push({ type: 'text_delta', text: String(event.text ?? '') });
            else if (event.type === 'tool_use') stream.push({ type: 'tool_call_start', toolCallId: String(event.tool_call_id ?? event.name ?? 'hermes-tool'), name: String(event.name ?? 'tool'), args: event.input ?? {} });
            else if (event.type === 'tool_result') stream.push({ type: 'tool_call_end', toolCallId: String(event.tool_call_id ?? event.name ?? 'hermes-tool'), name: String(event.name ?? 'tool'), result: event.output ?? '', isError: !!event.is_error, durationMs: event.duration_ms ?? 0 });
            else if (event.type === 'result') {
              if (event.exit_code) fail(event.error || `Hermes exited with code ${event.exit_code}.`);
              else stream.push({ type: 'turn_end', stopReason: 'stop', usage: { inputTokens: event.tokens?.input ?? 0, outputTokens: event.tokens?.output ?? 0, cacheRead: event.tokens?.cache_read ?? 0, cacheWrite: event.tokens?.cache_write ?? 0 } });
            }
          }
        });
        await new Promise((resolve) => child.on('close', (code, sig) => {
          clearTimeout(timer); signal?.removeEventListener('abort', stop);
          if (signal?.aborted) return resolve();
          if (code !== 0 && !stream.error) fail(stderr.trim() || `Hermes exited with code ${code ?? sig ?? 'unknown'}.`);
          resolve();
        }));
      });
    },
  };
}

export const _test = { textFromContent, commandFor };
