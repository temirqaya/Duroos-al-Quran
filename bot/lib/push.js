// Уведомления с сайта на телефон (Web Push, RFC 8291 и 8292). Ключи создаются здесь сами и наружу не выходят.
import { kv, testing } from './sdk.js';
const te = new TextEncoder(), C = crypto.subtle, SITE = 'https://temirqaya.github.io/Duroos-al-Quran/';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { r.set(x, i); i += x.length; } return r; };
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
async function keys() {
  let k = await kv.get('vapid');
  if (!k) { const p = await C.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); k = { pub: b64(await C.exportKey('raw', p.publicKey)), jwk: await C.exportKey('jwk', p.privateKey) }; await kv.set('vapid', k); }
  return k;
}
export const pushKey = async () => (await keys()).pub;
const idOf = async u => b64(await C.digest('SHA-256', te.encode(u))).slice(0, 24);
export async function pushSub(s, g) {
  if (!s || typeof s.endpoint !== 'string' || s.endpoint.length > 1000 || !(HOSTS.test(s.endpoint) || testing() && s.endpoint.startsWith('http://127.0.0.1:')) || !s.keys) return false;
  try { if (un(s.keys.p256dh).length !== 65 || un(s.keys.auth).length !== 16) return false; } catch { return false; }
  const id = 'p:' + await idOf(s.endpoint), old = await kv.get(id);
  if (!old) { const n = await kv.get('pn') || 0; if (n >= 5000) return false; await kv.set('pn', n + 1); }
  const v = { e: s.endpoint, k: s.keys.p256dh, a: s.keys.auth, g: g === 'w' || g === 'm' ? g : '' }; await kv.set(id, v);
  if (!old) await pushOne(v, { t: 'Уведомления включены 🌿', b: 'Будем напоминать вам о Коране. Отключить можно в колокольчике на сайте.' }).catch(() => {});
  return true;
}
async function drop(id) { if (await kv.get(id)) { await kv.delete(id); await kv.set('pn', Math.max(0, (await kv.get('pn') || 1) - 1)); } }
export const pushOff = async e => drop('p:' + await idOf(String(e)));
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await C.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await C.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
async function seal(v, text) {
  const ua = un(v.k), me = await C.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await C.exportKey('raw', me.publicKey));
  const dh = new Uint8Array(await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(un(v.a), dh, join(te.encode('WebPush: info\0'), ua, pub), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await C.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), pub, new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv }, key, join(te.encode(text), new Uint8Array([2])))));
}
async function pushOne(v, m) {
  const k = await keys(), h = b64(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64(te.encode(JSON.stringify({ aud: new URL(v.e).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: SITE })));
  const sig = b64(await C.sign({ name: 'ECDSA', hash: 'SHA-256' }, await C.importKey('jwk', k.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), te.encode(h)));
  const r = await fetch(v.e, { method: 'POST', headers: { ttl: '21600', urgency: 'normal', 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', authorization: `vapid t=${h}.${sig}, k=${k.pub}` }, body: await seal(v, JSON.stringify(m)), signal: AbortSignal.timeout(15000) });
  await r.body?.cancel(); return r.status;
}
const cut = (t, n) => t.length <= n ? t : t.slice(0, t.lastIndexOf(' ', n)) + '…';
// Кто включил уведомления без входа, получает только общие напоминания по расписанию, не сообщения учителя.
export async function pushTask(i, again) {
  const r = await kv.entries({ prefix: 'p:', limit: 20, ...(i.cursor ? { cursor: i.cursor } : {}) });
  const m = i.m || (i.c.k === 'card' ? { t: cut(i.c.h || 'Уроки Корана', 60), b: cut(i.c.x.split('\n').filter(x => x.trim()).join(' '), 170) } : { t: 'Сообщение от учителя', b: 'Откройте бота в Telegram.' });
  for (const [id, v] of r.entries) {
    if (!(i.g === 'all' ? v.g || i.s : v.g === i.g)) continue;
    try { const c = await pushOne(v, m); if (c === 404 || c === 410) await drop(id); else if (c >= 400) console.error('push ' + c); } catch (e) { console.error(String(e)); }
  }
  if (r.cursor) await again({ ...i, cursor: r.cursor });
}
// «Загляните»: раз в день в 18:00, если учитель не включил на этот день своё напоминание.
export const LOOK = [['Аят ждёт вас 🌿', 'Откройте урок на пять минут. Пусть день пройдёт с Кораном.'], ['Как ваше чтение?', 'Повторите сегодня хотя бы один аят.'], ['Загляните к нам', 'Ваша книга на полке, на той же странице.'], ['Один аят', 'Послушайте его три раза и повторите за голосом.'], ['Минутка тишины', 'Отложите дела и послушайте Коран.'], ['Сегодня пятница', 'Не забудьте суру Аль-Кахф и салаваты Пророку ﷺ'], ['Неделя позади', 'Вспомните, что выучили, и повторите вслух.']];
