// Проверка на настоящем движке Cloudflare с поддельным Telegram.
import http from 'node:http'; import { createHash } from 'node:crypto';
const OUT = [], W = 'http://127.0.0.1:8787', sec = createHash('sha256').update('duroos 1:TEST').digest('hex'); let hook = '', lim = false;
const PUSH = []; let gone = false;
http.createServer((q, s) => { if (q.url.startsWith('/push/')) { const B = []; q.on('data', d => B.push(d)); q.on('end', () => { PUSH.push([q.url, Buffer.concat(B), q.headers]); s.statusCode = q.url === '/push/c' && gone ? 410 : 201; s.end(); }); return; }
let b = ''; q.on('data', d => b += d); q.on('end', () => { const m = q.url.split('/').pop(), p = JSON.parse(b || '{}'); let r = { ok: true, result: { message_id: 1 } };
  if (m === 'getWebhookInfo') r.result = { url: hook }; if (m === 'setWebhook') hook = p.url;
  if (/^send/.test(m) && p.chat_id === 101) r = { ok: false, error_code: 403, description: 'blocked' };
  if (/^send/.test(m) && p.chat_id === 121 && !lim) { lim = true; r = { ok: false, error_code: 429, description: 'slow', parameters: { retry_after: 1 } }; }
  if (r.ok) OUT.push([m, p]); s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(r)); }); }).listen(9099);
const wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (n, v) => { console.log(v ? '✓' : '✗', n); if (!v) bad++; };
for (let i = 0; i < 60; i++) { try { await fetch(W + '/x'); break; } catch { await wait(1000); } }
const post = (u, s = sec) => fetch(W + '/tg', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': s }, body: JSON.stringify(u) });
const msg = (id, text) => post({ message: { chat: { id, type: 'private' }, from: { id, first_name: 'Имя' + id }, text } });
const press = (id, data) => post({ callback_query: { id: 'q', from: { id }, data, message: { message_id: 5, chat: { id } } } });
const pg = await (await fetch(W)).text(); ok('страница «Бот работает»', /Бот работает/.test(pg)); ok('подключился: ' + hook, /\/tg$/.test(hook));
if (!hook) console.log('✗ отладка', JSON.stringify(OUT), pg.slice(-420));
ok('чужой запрос отклонён', (await post({}, 'x')).status === 403);
await msg(1, '/uchitel'); const T = OUT.map(o => o[1].text || '').join('\n'), l = g => new RegExp(`start=(${g}_\\w+)`).exec(T)[1]; ok('хозяйка и ссылки', !!l('w') && !!l('m'));
ok('напоминания сразу включены, хозяйке тоже', /включено: 16 из 16/.test(OUT.at(-1)[1].text) && /Вам тоже приходит/.test(OUT.at(-1)[1].text)); await press(1, 'me:0');
await press(1, 'me'); await press(1, 'me:w'); ok('присылать и мне', /Вам тоже приходит: сёстрам/.test(OUT.at(-1)[1].text)); await press(1, 'me:0'); ok('не присылать мне', /не приходят/.test(OUT.at(-1)[1].text)); await press(9, 'me:w');
await msg(1, '/start'); ok('старт у хозяйки как у всех', OUT.at(-2)[0] === 'sendPhoto' && !/Меню учителя/.test(JSON.stringify(OUT.slice(-2)))); ok('разделы внизу', OUT.at(-1)[1].reply_markup.keyboard.flat().filter(b => b.web_app).length === 4); await msg(1, 'салам'); ok('обычное слово меню не открывает', !/Меню учителя/.test(OUT.at(-1)[1].text)); await msg(1, 'Учитель'); ok('слово «учитель» открывает', /Меню учителя/.test(OUT.at(-1)[1].text));
await msg(9, '/uchitel'); ok('чужой не учитель', /только для учителя/.test(OUT.at(-1)[1].text));
await press(9, 'home'); await press(9, 'home:ios'); ok('ярлык видят все', /Safari/.test(OUT.at(-1)[1].text) && OUT.at(-1)[1].chat_id === 9); await msg(9, '/yarlyk'); ok('команда /yarlyk', /Какой у вас телефон/.test(OUT.at(-1)[1].text)); ok('список команд', OUT.some(o => o[0] === 'setMyCommands'));
for (let i = 100; i < 160; i++) await msg(i, '/start ' + l(i % 2 ? 'w' : 'm'));
await press(1, 'new'); await msg(1, 'Урок завтра\nПриходите'); await press(1, 'i:n:urok'); await press(1, 'g:n:w'); let a = OUT.length; await press(1, 'now');
for (let i = 0; i < 25 && !OUT.slice(a).some(o => /Отправлено/.test(o[1].text || '')); i++) await wait(1000);
let S = OUT.slice(a).filter(o => o[0] === 'sendPhoto').map(o => o[1].chat_id); ok(`29 сёстрам по одному: ${S.length}`, S.length === 29 && new Set(S).size === 29 && S.every(x => x % 2)); ok('отчёт учителю', OUT.slice(a).some(o => /Отправлено: 29/.test(o[1].text || '')));
// напоминание по расписанию: через минуту от сейчас
const t = new Date(Date.now() + 108e5 + 6e4).toISOString().slice(11, 16); await press(1, 'new'); await msg(1, 'Напоминание\nПо времени'); await press(1, 'i:n:-'); await press(1, 'g:n:m'); await press(1, 'd:n:x'); await press(1, 't:n:' + t); a = OUT.length;
const cron = () => fetch(W + '/cdn-cgi/handler/scheduled?cron=*+*+*+*+*'); await cron(); await wait(1500); ok('раньше времени молчит', OUT.length === a);
await wait(62000); await cron(); await cron(); await wait(8000); S = OUT.slice(a).filter(o => /По времени/.test(o[1].text || '')).map(o => o[1].chat_id); ok(`в срок 30 братьям, один раз: ${S.length}`, S.length === 30 && new Set(S).size === 30);
// общий хатм: до Рамадана закрыт, учитель открыл, джуз берёт один человек
const HT = async id => { await msg(id, '📖 Общий хатм'); return OUT.at(-1)[1]; }; ok('хатм ждёт Рамадана', /До Рамадана/.test((await HT(103)).text));
await press(1, 'hatm'); await press(103, 'h:5'); await press(105, 'h:5'); ok('джуз занят', /⏳/.test(JSON.stringify((await HT(105)).reply_markup)) && /Ваш джуз: <b>5/.test((await HT(103)).text)); ok('у братьев свой хатм', !/⏳/.test(JSON.stringify((await HT(104)).reply_markup)));
await press(103, 'hd:5'); for (let n = 1; n <= 30; n++) { await press(103, 'h:' + n); await press(103, 'hd:' + n); } await wait(7000); a = OUT.filter(o => /Хатм №1 завершён/.test(o[1].caption || '')); ok(`дуа хатма сёстрам: ${a.length}`, a.length === 29 && a.every(o => o[1].chat_id % 2) && /p-605/.test(JSON.stringify(a[0][1]))); ok('начался второй хатм', /Общий хатм №2/.test((await HT(103)).text)); await press(1, 'hatm');
await msg(103, '🌸 Дуа дня'); ok('дуа дня', /Дуа дня/.test(OUT.at(-1)[1].text || '') && /<blockquote>/.test(OUT.at(-1)[1].text));
await msg(103, '🕌 Коран книгой'); ok('Коран в чате', /mushaf\/0\.png/.test(OUT.at(-1)[1].photo)); await press(103, 'k:1'); ok('листание', OUT.some(o => o[0] === 'editMessageMedia' && /mushaf\/1\.png/.test(o[1].media.media))); await press(103, 'ks:1:0'); await press(103, 'k:49'); await msg(103, '🕌 Коран книгой'); ok('помнит страницу', /mushaf\/49\.png/.test(OUT.at(-1)[1].photo));
await msg(103, '🤲 Дуа'); ok('темы дуа', /Выберите тему/.test(OUT.at(-1)[1].text)); await press(103, 'L:d:1'); await press(103, 'M:d:9'); ok('дуа в чате', /<blockquote>/.test(OUT.at(-1)[1].text || '') || OUT.slice(-3).some(o => /<blockquote>/.test(o[1].text || ''))); await msg(103, '🌍 Перевод'); ok('перевод страницы', /QuranEnc/.test(OUT.at(-1)[1].text)); await msg(103, '💡 Тафсир'); ok('тафсир страницы', /Мухтасар/.test(OUT.at(-1)[1].text));
await msg(103, '🌿 Сунны пятницы'); ok('сунны пятницы сёстрам', /Сунны пятницы/.test(OUT.at(-1)[1].caption || OUT.at(-1)[1].text) && /Помочь семье/.test(OUT.at(-1)[1].caption || OUT.at(-1)[1].text));
// уведомления с сайта: подписка, расшифровка, группы, отписка
const { webcrypto: { subtle: K } } = await import('node:crypto'), e = new TextEncoder(), u8 = s => new Uint8Array(Buffer.from(s, 'base64url')), cat = (...a) => new Uint8Array(Buffer.concat(a.map(x => Buffer.from(x))));
const P = async (p, b) => { const r = await fetch(W + p, b ? { method: 'POST', body: JSON.stringify(b) } : {}); return [r.status, await r.json()]; }, hk = async (salt, ikm, info, n) => new Uint8Array(await K.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await K.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
const pk = (await P('/push/key'))[1].key; ok('ключ уведомлений', u8(pk).length === 65 && (await P('/push/key'))[1].key === pk);
ok('чужой адрес не принят', (await P('/push/sub', { sub: { endpoint: 'https://evil.example/x', keys: { p256dh: 'a', auth: 'b' } } }))[0] === 400);
const U = {}; for (const [n, g] of [['a', ''], ['b', 'w'], ['c', 'm']]) { const k = await K.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await K.exportKey('raw', k.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16)); U[n] = { k, pub, auth }; const r = await P('/push/sub', { g, sub: { endpoint: 'http://127.0.0.1:9099/push/' + n, keys: { p256dh: Buffer.from(pub).toString('base64url'), auth: Buffer.from(auth).toString('base64url') } } }); if (r[0] !== 200) ok('подписка ' + n, false); }
const open = async ([url, B, H]) => { const x = U[url.slice(6)], salt = B.subarray(0, 16), sp = new Uint8Array(B.subarray(21, 86)), dh = new Uint8Array(await K.deriveBits({ name: 'ECDH', public: await K.importKey('raw', sp, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, x.k.privateKey, 256)), ikm = await hk(x.auth, dh, cat(e.encode('WebPush: info\0'), x.pub, sp), 32);
  const d = new Uint8Array(await K.decrypt({ name: 'AES-GCM', iv: await hk(salt, ikm, e.encode('Content-Encoding: nonce\0'), 12) }, await K.importKey('raw', await hk(salt, ikm, e.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']), B.subarray(86)));
  const [, t, kk] = /vapid t=([^,]+), k=(.+)/.exec(H.authorization), [a, b, c] = t.split('.'), good = await K.verify({ name: 'ECDSA', hash: 'SHA-256' }, await K.importKey('raw', u8(kk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), u8(c), e.encode(a + '.' + b));
  return { n: url.slice(6), good, ...JSON.parse(Buffer.from(d.subarray(0, -1)).toString()) }; };
let R = await Promise.all(PUSH.map(open)); ok('приветствие расшифровано, подпись верна', R.length === 3 && R.every(x => x.good && /включены/.test(x.t)));
PUSH.length = 0; gone = true; await press(1, 'new'); await msg(1, 'Урок завтра\nПриходите'); await press(1, 'i:n:-'); await press(1, 'g:n:all'); await press(1, 'now'); await wait(9000);
R = await Promise.all(PUSH.map(open)); ok('сообщение учителя: только вошедшим ' + R.map(x => x.n), R.map(x => x.n).sort().join() === 'b,c' && R[0].t === 'Урок завтра' && R[0].b === 'Приходите');
PUSH.length = 0; await press(1, 'new'); await msg(1, 'Ещё\nраз'); await press(1, 'i:n:-'); await press(1, 'g:n:all'); await press(1, 'now'); await wait(9000); ok('ушедший (410) удалён ' + PUSH.map(x => x[0]), PUSH.length === 1);
PUSH.length = 0; await P('/push/off', { endpoint: 'http://127.0.0.1:9099/push/b' }); await press(1, 'new'); await msg(1, 'Три\nраза'); await press(1, 'i:n:-'); await press(1, 'g:n:all'); await press(1, 'now'); await wait(7000); ok('отписка', !PUSH.length);
process.exit(bad ? 1 : 0);
