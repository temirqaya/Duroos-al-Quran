// Хранилище, очередь и Telegram для бота на Cloudflare (Durable Object).
let S, TOKEN, BASE, TEST = false;
export const bind = (storage, env) => { S = storage; TOKEN = env.BOT_TOKEN; BASE = env.TG_API || 'https://api.telegram.org'; TEST = !!env.TG_API; };
export const testing = () => TEST;
export class BotApiError extends Error { constructor(r) { super(`${r.error_code}: ${r.description}`); this.code = r.error_code; this.description = r.description; this.parameters = r.parameters; } }
export const api = new Proxy({}, { get: (_, method) => async body => {
  const r = await fetch(`${BASE}/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(20000) });
  const j = await r.json(); if (!j.ok) throw new BotApiError(j); return j.result;
} });
const live = w => w && (!w.x || w.x > Date.now());
export const kv = {
  async get(k) { const w = await S.get('k:' + k); return live(w) ? w.v : undefined; },
  async set(k, v, o = {}) { await S.put('k:' + k, { v, ...(o.ttl ? { x: Date.now() + o.ttl * 1000 } : {}) }); },
  async delete(k) { await S.delete('k:' + k); },
  async entries({ prefix, limit, cursor }) {
    const m = [...await S.list({ prefix: 'k:' + prefix, limit, ...(cursor ? { startAfter: cursor } : {}) })];
    return { entries: m.filter(([, w]) => live(w)).map(([k, w]) => [k.slice(2), w.v]), cursor: m.length === limit ? m[m.length - 1][0] : undefined };
  }
};
const wake = async () => { const m = [...await S.list({ prefix: 'q:', limit: 1 })]; if (m.length) await S.setAlarm(Math.max(Date.now(), +m[0][0].slice(2, 15))); };
export const tasks = {
  async enqueue(name, input, o = {}) { await S.put(`q:${Date.now() + (o.delay || 0) * 1000}:${crypto.randomUUID()}`, input); await wake(); },
  // Одна порция за раз: у бесплатного тарифа не больше 50 обращений за запуск.
  async next(run) {
    const m = [...await S.list({ prefix: 'q:', limit: 1 })]; if (!m.length) return;
    const [k, i] = m[0]; if (+k.slice(2, 15) <= Date.now() + 50) { await S.delete(k); try { await run(i); } catch (e) { console.error(String(e)); } }
    await wake();
  }
};
