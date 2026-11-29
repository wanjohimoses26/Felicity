// Felicity credential vault: named secrets stay in the platform secret store while this module
// keeps only non-sensitive account metadata in memory/config. It rotates accounts after quota,
// rate-limit, auth and transient provider failures, with a cooldown to avoid retry storms.
const ID = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const now = () => Date.now();
const normalize = (a, index = 0) => ({
  id: String(a.id ?? '').trim().toLowerCase(),
  label: String(a.label ?? a.id ?? '').trim().slice(0, 80),
  provider: String(a.provider ?? 'gemini').trim().toLowerCase(),
  enabled: a.enabled !== false,
  failures: Number.isFinite(a.failures) ? Math.max(0, a.failures) : 0,
  cooldownUntil: Number.isFinite(a.cooldownUntil) ? a.cooldownUntil : 0,
  lastUsed: Number.isFinite(a.lastUsed) ? a.lastUsed : 0,
  priority: Number.isFinite(a.priority) ? a.priority : index,
});

export const vaultSecretName = (provider, id) => {
  const p = String(provider ?? '').toLowerCase();
  const a = String(id ?? '').toLowerCase();
  if (!ID.test(p) || !ID.test(a)) throw new Error('Account names may use letters, numbers, dashes and underscores.');
  return `felicity-${p}-${a}`;
};

export function createVault({ secrets, accounts = [], clock = now, cooldownMs = 60_000 } = {}) {
  if (!secrets?.get || !secrets?.set || !secrets?.delete) throw new Error('A secure secret store is required.');
  let list = accounts.map((a, i) => normalize(a, i)).filter((a) => ID.test(a.id) && ID.test(a.provider));
  const saveable = () => list.map(({ id, label, provider, enabled, failures, cooldownUntil, lastUsed, priority }) => ({ id, label, provider, enabled, failures, cooldownUntil, lastUsed, priority }));
  const get = (provider = 'gemini') => list.filter((a) => a.provider === provider && a.enabled && a.cooldownUntil <= clock()).sort((a, b) => a.priority - b.priority || a.lastUsed - b.lastUsed || a.id.localeCompare(b.id));
  return {
    accounts: () => saveable(),
    add: async ({ id, label, provider = 'gemini', key }) => {
      const a = normalize({ id, label, provider });
      if (!ID.test(a.id) || !ID.test(a.provider)) throw new Error('Invalid account name.');
      if (!String(key ?? '').trim()) throw new Error('The key cannot be empty.');
      await secrets.set(vaultSecretName(a.provider, a.id), String(key).trim());
      a.priority = list.filter((x) => x.provider === a.provider).length;
      list = [...list.filter((x) => !(x.id === a.id && x.provider === a.provider)), a];
      return a;
    },
    remove: async (provider, id) => {
      await secrets.delete(vaultSecretName(provider, id));
      list = list.filter((a) => !(a.provider === provider && a.id === id));
    },
    next: (provider = 'gemini') => get(provider)[0] ?? null,
    key: async (provider = 'gemini') => {
      for (const a of get(provider)) {
        const key = await secrets.get(vaultSecretName(a.provider, a.id));
        if (key) { a.lastUsed = clock(); return { account: a, key }; }
        a.enabled = false;
      }
      return null;
    },
    report: (provider, id, reason = 'transient') => {
      const a = list.find((x) => x.provider === provider && x.id === id);
      if (!a) return;
      const hard = /quota|rate|limit|unauthor|invalid|expired/i.test(reason);
      a.failures += 1;
      a.cooldownUntil = clock() + (hard ? cooldownMs : Math.min(cooldownMs * 4, 15 * 60_000));
    },
    clearFailure: (provider, id) => {
      const a = list.find((x) => x.provider === provider && x.id === id);
      if (a) { a.failures = 0; a.cooldownUntil = 0; }
    },
    exportState: () => saveable(),
  };
}
