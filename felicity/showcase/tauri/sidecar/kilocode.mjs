// KiloCode's OpenAI-compatible gateway for Classic mode only.
// Credentials are supplied by the caller (the existing AuthStorage/vault owns persistence).
export const KILO_BASE_URL = 'https://ai-gateway.kilo.ai/api/v1';
export const KILO_MODELS_URL = `${KILO_BASE_URL}/models`;
export const KILO_FREE_MODEL = 'kilo-auto/free';

const asArray = (body) => Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
const idOf = (m) => String(m?.id ?? m?.name ?? '').trim();
const isFree = (m) => m?.free === true || m?.pricing?.prompt === '0' && m?.pricing?.completion === '0' || /:free$|^kilo-auto\/free$/i.test(idOf(m));
const canSeeImages = (m) => m?.architecture?.input_modalities?.includes?.('image') || m?.capabilities?.vision === true || m?.vision === true || /vision|vl|gemma-3|gemma-4/i.test(idOf(m));

export const normalizeKiloModels = (body) => asArray(body).map((m) => ({
  id: idOf(m), name: String(m?.name ?? idOf(m)), free: isFree(m), vision: canSeeImages(m), raw: m,
})).filter((m) => m.id);

export async function fetchKiloModels({ fetchImpl = fetch, signal } = {}) {
  const r = await fetchImpl(KILO_MODELS_URL, { signal, headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`KiloCode models request failed (${r.status})`);
  return normalizeKiloModels(await r.json());
}

export const freeKiloModels = (models) => models.filter((m) => m.free);
export const chooseKiloModels = (models, { reasoning = '', vision = '' } = {}) => {
  const all = Array.isArray(models) ? models : [];
  const free = freeKiloModels(all);
  const pool = free.length ? free : all;
  const selectedReasoning = pool.some((m) => m.id === reasoning) ? reasoning : pool.find((m) => m.id === KILO_FREE_MODEL)?.id ?? pool[0]?.id ?? '';
  const visionPool = pool.filter((m) => m.vision);
  const selectedVision = visionPool.some((m) => m.id === vision) ? vision : visionPool.find((m) => m.id === KILO_FREE_MODEL)?.id ?? visionPool[0]?.id ?? selectedReasoning;
  return { reasoning: selectedReasoning, vision: selectedVision, models: pool, freeOnly: free.length > 0 };
};

export const kiloRequest = ({ apiKey, model, messages, signal, fetchImpl = fetch, ...extra }) => {
  if (!apiKey) throw new Error('KiloCode API key is missing');
  if (!model) throw new Error('KiloCode model is missing');
  return fetchImpl(`${KILO_BASE_URL}/chat/completions`, {
    method: 'POST', signal,
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model, messages, ...extra }),
  });
};

export const kiloModelForTurn = ({ hasImage, reasoning, vision }) => hasImage ? vision || reasoning : reasoning;
