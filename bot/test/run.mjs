// Проверка на настоящем движке Cloudflare с поддельным Telegram.
import http from 'node:http'; import { createHash } from 'node:crypto';
const OUT = [], W = 'http://127.0.0.1:8787', sec = createHash('sha256').update('duroos 1:TEST').digest('hex'); let hook = '', lim = false;
http.createServer((q, s) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { const m = q.url.split('/').pop(), p = JSON.parse(b || '{}'); let r = { ok: true, result: { message_id: 1 } };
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
process.exit(bad ? 1 : 0);
