import { DurableObject } from 'cloudflare:workers';
import { bind, api, kv, tasks } from './lib/sdk.js';
import { onMessage, onButton, sendTask, tick } from './lib/core.js';

const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('duroos ' + t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const page = (h, t, ok) => new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Бот</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#1d4477;font:18px/1.5 -apple-system,sans-serif"><main style="background:#fdf6d8;color:#6b5233;border-radius:24px;padding:32px 28px;margin:24px;max-width:340px;text-align:center"><h1 style="font-size:26px;margin:0 0 12px">${h}</h1><p style="margin:0">${t}</p></main></body></html>`, { status: ok ? 200 : 503, headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' } });

export class Bot extends DurableObject {
  constructor(ctx, env) { super(ctx, env); bind(ctx.storage, env); }
  async update(u) { try { if (u.message) await onMessage(u.message); else if (u.callback_query) await onButton(u.callback_query); } catch (e) { console.error(String(e)); } }
  async minute() { await tick(); }
  async alarm() { await tasks.next(sendTask); }
  // Открыли страницу: подключаем бота к этому адресу (повторно ничего не меняет).
  async link(origin, secret) {
    try {
      const url = origin + '/tg', i = await api.getWebhookInfo();
      if (i.url !== url || await kv.get('hook') !== secret) { await api.setWebhook({ url, secret_token: secret, allowed_updates: ['message', 'callback_query'], max_connections: 5 });
        await api.setMyCommands({ commands: [{ command: 'start', description: 'Начать' }, { command: 'yarlyk', description: 'Ярлык на экран телефона' }, { command: 'stop', description: 'Отключить напоминания' }] }); await kv.set('hook', secret); }
      return 'ok';
    } catch (e) { return e.code === 401 || e.code === 404 ? 'key' : 'net'; }
  }
}
const bot = env => env.BOT.get(env.BOT.idFromName('main'));
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!env.BOT_TOKEN) return page('Нужен ключ бота', 'Добавьте в Cloudflare секрет BOT_TOKEN и обновите эту страницу.');
    const secret = await hash(env.BOT_TOKEN);
    if (u.pathname === '/tg') {
      if (req.method !== 'POST' || req.headers.get('x-telegram-bot-api-secret-token') !== secret) return new Response('', { status: 403 });
      await bot(env).update(await req.json()); return new Response('ok');
    }
    if (u.pathname !== '/') return new Response('', { status: 404 });
    const r = await bot(env).link(env.PUBLIC_URL || u.origin, secret);
    return r === 'ok' ? page('Бот работает ✅', 'Откройте его в Telegram: <a href="https://t.me/duroos_alquran_bot" style="color:#b3273f">@duroos_alquran_bot</a>', true)
      : r === 'key' ? page('Ключ не подошёл', 'Скопируйте ключ в BotFather ещё раз и замените секрет BOT_TOKEN.') : page('Telegram не ответил', 'Обновите страницу через минуту.');
  },
  async scheduled(_, env) { if (env.BOT_TOKEN) await bot(env).minute(); }
};
