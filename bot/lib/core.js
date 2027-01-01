import { api, kv, tasks, BotApiError } from './sdk.js';
import { READY, ASR } from './texts.js';
import { DUA, DUAR } from './dua.js';
import { SURAS } from './suras.js';
import { pushTask, LOOK } from './push.js';

export const SITE = 'https://temirqaya.github.io/Duroos-al-Quran/';
const IMG = SITE + 'bot/img/', NAME = 'duroos_alquran_bot';
const PICS = { koran: '📖 Читай Коран', urok: '🌸 Уроки Корана', znanie: '🤲 Прибавь мне знаний', legko: '🌿 Коран облегчён', isceleniye: '💛 Исцеление', juma: '🕌 Пятница', kahf: '🌙 Аль-Кахф' };
const DAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'], SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WHO = { w: 'сёстрам', m: 'братьям', all: 'всем' };
const homeBtn = { text: '📲 Ярлык на экран телефона', callback_data: 'home' };
const esc = t => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rnd = () => { let s = ''; for (let i = 0; i < 4; i++) s += Math.random().toString(36).slice(2, 7); return s; };
// Москва и Крым: всегда UTC+3
export const now = (ms = Date.now()) => { const d = new Date(ms + 108e5); return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes(), date: d.toISOString().slice(0, 10) }; };
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
const openBtn = { text: '📖 Открыть уроки', web_app: { url: SITE } };

export async function* all(prefix) {
  let cursor; do { const r = await kv.entries({ prefix, limit: 100, ...(cursor ? { cursor } : {}) }); yield* r.entries; cursor = r.cursor; } while (cursor);
}
const admins = async () => (await kv.get('admins', { consistent: true })) || [];
export const isAdmin = async id => (await admins()).some(a => a.id === id);

/* ---------- оформление ---------- */
// Первая строка жирная, строка «в кавычках» цитатой, источник курсивом.
export function pretty(h, x, src) {
  const L = String(x || '').split('\n').map((l, i, A) => src && i === A.length - 1 ? `<i>${esc(l)}</i>` : /^[\u0600-\u06ff]/.test(l) ? `<blockquote>${esc(l)}</blockquote>` : /^«.*»?$/.test(l.trim()) ? `<blockquote>${esc(l)}</blockquote>` : /^(Сура |Хадис)/.test(l.trim()) ? `<i>${esc(l)}</i>` : esc(l));
  return `${h ? `<b>${esc(h)}</b>\n\n` : ''}${L.join('\n').replace(/<\/blockquote>\n/g, '</blockquote>')}`;
}
// Дуа дня: каждый день следующая. В Рамадан добавляются дуа на ифтар и дуа Ночи Аль-Кадр.
function duaDay() {
  const t = dayNo(now().date), d = t - dayNo('2027-02-07'); let z = DUA[t % DUA.length];
  if (d === 1 || d === 11) z = DUAR.find(x => /ифтар/.test(x.h)) || z; if (d === 20 || d === 26) z = DUAR.find(x => /Кадр/.test(x.h)) || z;
  const L = z.x.trim().split('\n'), src = L.pop();
  return { k: 'card', h: `🤲 Дуа дня. ${z.h}`, x: `${z.r.replace(/\n/g, ' ')}\n\n${L.join('\n').trim()}\n\n${src}`, i: 1, cb: ['🤲 Все дуа', 'Ln:d'] };
}
export async function sendContent(chat, c) {
  if (c.k === 'dua') c = duaDay();
  const reply_markup = { inline_keyboard: [[c.cb ? btn(...c.cb) : c.go ? go(...c.go) : openBtn]] }, base = { chat_id: chat, reply_markup };
  if (c.k === 'card') {
    const text = pretty(c.h, c.x, c.i);
    if (c.img && (c.h + c.x).length < 950) return api.sendPhoto({ ...base, photo: `${IMG}${c.img}.jpg`, caption: text, parse_mode: 'HTML' });
    return api.sendMessage({ ...base, text, parse_mode: 'HTML', link_preview_options: c.img ? { url: `${IMG}${c.img}.jpg`, prefer_large_media: true, show_above_text: true } : { is_disabled: true } });
  }
  const m = { voice: 'sendVoice', photo: 'sendPhoto', audio: 'sendAudio', video: 'sendVideo', document: 'sendDocument', video_note: 'sendVideoNote' }[c.k];
  return api[m]({ ...base, [c.k]: c.f, ...(c.x ? { caption: c.x, caption_entities: c.e || [] } : {}) });
}
const title = c => c.k === 'dua' ? 'Дуа дня, каждый день новая' : c.k === 'card' ? (c.h || c.x).slice(0, 28) : { voice: 'Голосовое', photo: 'Фото', audio: 'Аудио', video: 'Видео', document: 'Файл', video_note: 'Кружок' }[c.k];
const whenTxt = b => `${b.d === null ? 'каждый день' : DAYS[b.d].toLowerCase()} в ${b.t}${b.sun ? ', за час до магриба в Симферополе' : ''}`;

/* ---------- отправка ---------- */
export async function broadcast(c, g, by) { await tasks.enqueue('send', { c, g, by, ok: 0, bad: 0 }); await tasks.enqueue('send', { push: 1, c, g, s: !by }); }
export async function sendTask(i) {
  if (i.push) return pushTask(i, x => tasks.enqueue('send', x, { delay: 1 }));
  const r = await kv.entries({ prefix: 'u:', limit: 25, ...(i.cursor ? { cursor: i.cursor } : {}) });
  let { ok, bad } = i;
  for (let n = i.skip || 0; n < r.entries.length; n++) {
    const [key, u] = r.entries[n]; if (i.g !== 'all' && u.g !== i.g) continue;
    try { await sendContent(+key.slice(2), i.c); ok++; } catch (e) {
      if (e instanceof BotApiError && e.code === 429) return tasks.enqueue('send', { ...i, ok, bad, skip: n }, { delay: ((e.parameters || {}).retry_after || 5) + 1 });
      if (e instanceof BotApiError && e.code === 403) await kv.delete(key); // ученик остановил бота
      bad++; console.error(String(e));
    }
  }
  if (r.cursor) return tasks.enqueue('send', { ...i, ok, bad, skip: 0, cursor: r.cursor }, { delay: 1 });
  if (i.by) await api.sendMessage({ chat_id: i.by, text: ok ? `✅ Отправлено: ${ok}${bad ? `\nНе дошло: ${bad}` : ''}` : 'Пока некому отправлять: ученики ещё не вошли в бота. Дайте им ссылку из меню «Ссылки для учеников».' });
}
// Заход солнца в Симферополе, минуты по Москве. Последний час пятницы начинаем за 60 минут до него.
export function sunset(date) {
  const R = Math.PI / 180, d = (Date.parse(date) - Date.UTC(2000, 0, 1, 12)) / 864e5 + .75, g = (357.529 + .98560028 * d) * R, q = 280.459 + .98564736 * d, l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / R, eq = ((q - ra + 180) % 360 + 360) % 360 - 180, f = 44.95 * R;
  return Math.round(720 + (45 - 34.1) * 4 - eq * 4 + Math.acos((Math.sin(-.833 * R) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec))) / R * 4);
}
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Раз в минуту: что пора отправить. Если Telegram опоздал, отправим в течение получаса, но не дважды.
export async function tick() {
  await grow();
  const n = now(); let own = false;
  for await (const [key, b] of all('b:')) {
    if (b.sun && n.day === b.d) { const t = hm(sunset(n.date) - b.sun); if (t !== b.t) { const f = await kv.get(key, { consistent: true }); if (f && f.sun) { await kv.set(key, { ...f, t }); b.t = t; } } }
    if (b.on && b.g === 'all' && (b.d === null || b.d === n.day)) own = true;
    if (!b.on || b.last === n.date || b.d !== null && b.d !== n.day) continue;
    const late = n.min - mins(b.t); if (late < 0 || late > 30) continue;
    const f = await kv.get(key, { consistent: true }); if (!f || !f.on || f.last === n.date) continue;
    await kv.set(key, { ...f, last: n.date }); await broadcast(f.c.k === 'dua' ? duaDay() : f.c, f.g);
  }
  if (!own && n.min >= 1080 && n.min < 1110 && await kv.get('look') !== n.date) { await kv.set('look', n.date); const [t, b] = LOOK[n.day]; await tasks.enqueue('send', { push: 1, m: { t, b }, g: 'all', s: true }); }
}

/* ---------- меню учителя ---------- */
const say = (chat, text, rows, edit) => {
  const p = { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(rows ? { reply_markup: { inline_keyboard: rows } } : {}) };
  return edit ? api.editMessageText({ ...p, message_id: edit }).catch(e => { if (!/not modified/.test(String(e.description))) return api.sendMessage(p); }) : api.sendMessage(p);
};
const btn = (text, callback_data) => ({ text, callback_data }), back = [btn('‹ Меню', 'menu')];
// В меню сразу видно, придёт ли что-нибудь: сколько напоминаний включено, что ближайшее и приходит ли самому учителю.
async function menu(chat, edit) {
  const n = now(), B = []; let off = 0, near = null; for await (const [, b] of all('b:')) { if (!b.on) { off++; continue; } B.push(b); const d = b.d === null ? 0 : (b.d - n.day + 7) % 7; let w = d * 1440 + mins(b.t) - n.min; if (w < 0 || w === 0 && b.last === n.date) w += b.d === null ? 1440 : 10080; if (!near || w < near[0]) near = [w, b]; }
  let pupils = 0; for await (const _ of all('u:')) pupils++; const me = await kv.get(`u:${chat}`);
  const day = near && (x => x === 0 ? 'сегодня' : x === 1 ? 'завтра' : DAYS[(n.day + x) % 7].toLowerCase())(Math.floor((n.min + near[0]) / 1440));
  return say(chat, `<b>Меню учителя</b>\n\n${B.length ? `✅ Напоминаний включено: ${B.length} из ${B.length + off}\nБлижайшее: ${day} в ${near[1].t}, ${WHO[near[1].g]}` : '⏸ <b>Напоминания выключены</b>, ученикам ничего не приходит. Нажмите «Включить напоминания».'}\n👥 Учеников в боте: ${pupils}\n${me ? `🔔 Вам тоже приходит: ${me.g === 'm' ? 'братьям' : 'сёстрам'}` : '🔕 Вам самим напоминания не приходят'}\n\nНапишите рассылку, и она придёт каждому ученику лично.`,
    [...(off && !B.length ? [[btn('✅ Включить напоминания', 'allon')]] : []), [btn('✍️ Новая рассылка', 'new')], [btn('🗓 Напоминания', 'list')], [btn(me ? '🔕 Не присылать мне' : '🔔 Присылать и мне', me ? 'me:0' : 'me')], [btn(await kv.get('hatm') ? '🌙 Закрыть хатм до Рамадана' : '🌙 Открыть хатм сейчас', 'hatm')], [btn('🔗 Ссылки для учеников', 'links')], [btn('👥 Ученики', 'users'), btn('👩‍🏫 Учителя', 'staff')], [homeBtn], [openBtn]], edit);
}
const state = { get: id => kv.get(`s:${id}`, { consistent: true }), set: (id, v) => kv.set(`s:${id}`, v, { ttl: 86400 }), del: id => kv.delete(`s:${id}`) };
const askWho = (chat, id, edit) => say(chat, 'Кому отправить?', [[btn('🌸 Сёстрам', `g:${id}:w`), btn('🌿 Братьям', `g:${id}:m`)], [btn('Всем', `g:${id}:all`)], back], edit);
const askDay = (chat, id, edit) => say(chat, 'Когда отправлять?', [...(id === 'n' ? [[btn('🚀 Сейчас', 'now')]] : []), [btn('Каждый день', `d:${id}:x`)], [1, 2, 3, 4].map(d => btn(SHORT[d], `d:${id}:${d}`)), [5, 6, 0].map(d => btn(SHORT[d], `d:${id}:${d}`)), back], edit);
const askTime = (chat, id, edit) => say(chat, 'Во сколько? Время московское.\n\nНажмите или напишите своё, например <b>20:30</b>', [['06:00', '07:00', '08:00', '09:00'], ['12:00', '15:00', '18:00', '19:00'], ['20:00', '21:00', '22:00']].map(r => r.map(t => btn(t, `t:${id}:${t}`))).concat([back]), edit);
const askPic = (chat, id, edit) => { const P = Object.entries(PICS).map(([k, n]) => btn(n, `i:${id}:${k}`)), R = []; while (P.length) R.push(P.splice(0, 2)); return say(chat, 'Выберите картинку', [...R, [btn('Без картинки', `i:${id}:-`)], back], edit); };

async function list(chat, edit) {
  const L = []; for await (const [k, b] of all('b:')) L.push([k.slice(2), b]);
  L.sort(([, a], [, b]) => (a.d ?? -1) - (b.d ?? -1) || mins(a.t) - mins(b.t)); const off = L.filter(([, b]) => !b.on).length;
  return say(chat, `<b>Напоминания</b>\n\n✅ включено, ⏸ не отправляется.\nНажмите, чтобы посмотреть, изменить или включить.`, [...L.map(([id, b]) => [btn(`${b.on ? '✅' : '⏸'} ${b.d === null ? 'ежедн.' : SHORT[b.d]} ${b.t} · ${title(b.c)}${b.g === 'all' ? '' : b.g === 'w' ? ' 🌸' : ' 🌿'}`, `b:${id}`)]), ...(off ? [[btn('Включить все', 'allon')]] : []), [btn('✍️ Новое', 'new')], back], edit);
}
async function one(chat, id, edit) {
  const b = await kv.get(`b:${id}`, { consistent: true }); if (!b) return list(chat, edit);
  return say(chat, `<b>${esc(title(b.c))}</b>\n\n${b.on ? '✅ Включено' : '⏸ Не отправляется'}\nКогда: ${whenTxt(b)}\nКому: ${WHO[b.g]}`, [[btn(b.on ? '⏸ Остановить' : '✅ Включить', `on:${id}`), btn('👁 Показать', `see:${id}`)], [btn('✏️ Текст', `e:${id}`), btn('🖼 Картинка', `p:${id}`)], [btn('🕗 Время', `ed:${id}`), btn('👥 Кому', `eg:${id}`)], [btn('🗑 Удалить', `del:${id}`)], [btn('‹ Напоминания', 'list')]], edit);
}
async function links(chat, edit) {
  let l = await kv.get('links', { consistent: true }); if (!l) { l = { w: rnd(), m: rnd() }; await kv.set('links', l); }
  const u = k => `https://t.me/${NAME}?start=${k}_${l[k]}`;
  return say(chat, `<b>Ссылки для учеников</b>\n\nПо ссылке ученик сразу попадает в свою группу и получает напоминания.\n\n🌸 Сёстрам:\n${u('w')}\n\n🌿 Братьям:\n${u('m')}\n\nКод для входа в уроки отправьте отдельно.`, [[btn('Сменить ссылки', 'relink')], back], edit);
}
async function users(chat, edit) {
  const N = { w: [], m: [] }; for await (const [, u] of all('u:')) (N[u.g] || N.w).push(u.n);
  const f = a => a.slice(0, 60).map(x => `• ${esc(x)}`).join('\n') || 'пока никого';
  return say(chat, `<b>Ученики в боте</b>\n\n🌸 Сёстры: ${N.w.length}\n${f(N.w)}\n\n🌿 Братья: ${N.m.length}\n${f(N.m)}`, [back], edit);
}
async function staff(chat, me, edit) {
  const A = await admins(), own = (A.find(a => a.id === me) || {}).own;
  return say(chat, `<b>Учителя</b>\n\nМогут писать рассылки:\n${A.map(a => `• ${esc(a.n)}${a.own ? ' (хозяйка бота)' : ''}`).join('\n')}`, [...(own ? [[btn('➕ Добавить учителя', 'invite')], ...A.filter(a => !a.own).map(a => [btn(`Убрать: ${a.n}`, `unst:${a.id}`)])] : []), back], edit);
}
// Готовые напоминания сразу включены: утром в 08:00 и вечером. Время, которое сегодня уже прошло, начнётся со следующего раза.
const passed = b => { const n = now(); return (b.d === null || b.d === n.day) && mins(b.t) <= n.min ? n.date : ''; };
const seedDua = () => { const b = { c: { k: 'dua' }, g: 'all', d: null, t: '13:00', on: true }; return kv.set('b:dua', { ...b, last: passed(b) }); };
const seedAsr = () => { const n = now(), t = hm(sunset(n.date) - 60), b = { c: { k: 'card', h: ASR.h, x: ASR.x, img: 'juma' }, g: 'all', d: 5, t, sun: 60, on: true }; return kv.set('b:asr', { ...b, last: passed(b) }); };
async function seed(from = 0) {
  for (let i = from; i < READY.length; i++) { const r = READY[i]; await kv.set(`b:0${i}`, { c: { k: 'card', h: r.h, x: r.x, img: r.img }, g: r.g, d: r.d, t: r.t, on: true, last: passed(r) }); }
  await seedDua(); await seedAsr(); await kv.set('ready', 6);
}
// Сунны пятницы для сестёр или братьев: с правками учителя, если они есть.
async function juma(g) { for await (const [, b] of all('b:')) if (b.d === 5 && b.g === g && b.c.img === 'juma') return b.c; const r = READY.find(x => x.img === 'juma' && x.g === g); return { k: 'card', h: r.h, x: r.x, img: r.img }; }
// Бот уже запущен, а правила стали новее: добавляем утренние и включаем напоминания, если учитель ещё ничего не включал.
async function grow() {
  const v = await kv.get('ready'); if (v === 6) return; const A = await admins(), own = A.find(a => a.own); if (!A.length) return;
  if (v >= 3) { if (v === 3) await seedDua(); await seedAsr(); await kv.set('ready', 6); return; }
  const L = []; for await (const e of all('b:')) L.push(e); const none = !L.some(([, b]) => b.on);
  if (v !== 2) { for (const k of ['b:05', 'b:06']) { const b = await kv.get(k); if (b && b.t === '09:00') await kv.set(k, { ...b, t: '08:00' }); } await seed(9); }
  if (none) for (const [k] of L) { const b = await kv.get(k); if (b && !b.on) await kv.set(k, { ...b, on: true, last: passed(b) }); }
  if (v === 2) { await seedDua(); await seedAsr(); } await kv.set('ready', 6);
  if (own && !await kv.get(`u:${own.id}`)) await kv.set(`u:${own.id}`, { g: 'w', n: own.n });
  if (own) { await say(own.id, none ? '<b>Напоминания включены</b> ✅\n\nТеперь они приходят два раза в день: утром в 08:00 и вечером. Вам тоже будут приходить, как сёстрам.' : 'Теперь напоминания приходят и вам, как сёстрам. Часть напоминаний выключена: проверьте список.').catch(() => {}); await menu(own.id).catch(() => {}); }
}

/* ---------- ярлык на экран: видят все ---------- */
const HOME = {
  ios: ['🍏 iPhone', ['Откройте <b>Safari</b> и вставьте туда ссылку на уроки. Чтобы скопировать, нажмите на неё ниже.', 'Нажмите <b>Поделиться</b>: квадрат со стрелкой вверх.', 'Пролистайте вниз и выберите <b>На экран «Домой»</b>.', 'Нажмите <b>Добавить</b>.']],
  and: ['🤖 Android', ['Откройте <b>Chrome</b> и вставьте туда ссылку на уроки. Чтобы скопировать, нажмите на неё ниже.', 'Нажмите <b>три точки</b> справа вверху.', 'Выберите <b>Добавить на главный экран</b> или <b>Установить приложение</b>.', 'Нажмите <b>Установить</b>.']]
};
const home = (chat, k) => k ? say(chat, `<b>Ярлык на ${k === 'ios' ? 'iPhone' : 'Android'}</b>\n\n${HOME[k][1].map((x, i) => `${i + 1}. ${x}`).join('\n\n')}\n\n🔗 <code>${SITE}</code>\n\nПотом откройте новый значок и один раз введите свой код. Дальше уроки открываются одним нажатием.`, [[btn(`У меня ${k === 'ios' ? 'Android' : 'iPhone'}`, `home:${k === 'ios' ? 'and' : 'ios'}`)]])
  : say(chat, '<b>Уроки как приложение</b> 📲\n\nНа экране телефона появится значок «Уроки Корана», и открывать бота каждый раз не придётся.\n\nКакой у вас телефон?', [[btn(HOME.ios[0], 'home:ios'), btn(HOME.and[0], 'home:and')]]);

/* ---------- кнопки внизу: разделы уроков ---------- */
const go = (text, k) => ({ text, web_app: { url: `${SITE}?go=${k}` } }), HOMETXT = '📲 Ярлык на экран', HATM = '📖 Общий хатм', DUATXT = '🌸 Дуа дня', BOOKTXT = '🕌 Коран книгой', JUMTXT = '🌿 Сунны пятницы';
const LES = { d: '🤲 Дуа', v: '❓ Вопросы', f: '🌟 32 фарза', j: '🎙 Таджвид' }, TRT = '🌍 Перевод', TFT = '💡 Тафсир';
// Со значком окошка только то, что открывается в приложении. Остальное прямо в чате и без кода.
// Раздел виден в боте, только если учитель открыл его ученикам на сайте (буквы в data/site.json).
let OPENK = ['dfv', 0];
async function opened(k) {
  if (Date.now() - OPENK[1] > 3e5) try { const r = await fetch(`${SITE}data/site.json?t=${Date.now()}`, { signal: AbortSignal.timeout(8000) }); if (r.ok) OPENK = [((await r.json()).k || {})[0] || '', Date.now()]; } catch {}
  return OPENK[0].includes(k);
}
const KEYS = tj => ({ resize_keyboard: true, input_field_placeholder: 'Выберите раздел', keyboard: [
  [BOOKTXT, go('📗 Элифбе', 'e')], [TRT, TFT], [LES.d, DUATXT], [LES.v, LES.f], [go('📋 Таблицы правил', 'r'), ...(tj ? [LES.j] : [])], [go('📿 Тасбих', 'tasbih'), go('🕌 Эзан и икамет', 'azan')], [go('🌙 Мой Рамадан', 'ramadan')], [HATM, go('🎧 Уроки', 'b-read')], [JUMTXT, HOMETXT]] });
const keys = async chat => api.sendMessage({ chat_id: chat, text: 'Выберите раздел внизу 👇', reply_markup: KEYS(await opened('j')) });

/* ---------- Коран книгой прямо в чате ---------- */
// Страницы Мусхафа картинками, без звука. Бот помнит, где ученик остановился. Дальше слева, как в арабской книге.
const LASTP = 604, sura1 = n => { const a = SURAS.findIndex(x => x[1] === n); let q = 0; SURAS.forEach((x, i) => { if (x[1] <= n) q = i; }); return a >= 0 ? a : q; };
const bkeys = n => ({ inline_keyboard: [[...(n < LASTP ? [btn('⬅️ Дальше', `k:${n + 1}`)] : []), ...(n ? [btn('Назад ➡️', `k:${n - 1}`)] : [])], [btn('📑 Суры', `ks:${n}:${Math.floor(sura1(n) / 30)}`), btn('🔢 Джузы', `kj:${n}`)], [btn('🌍 Перевод', `Tn:p:${n}`), btn('💡 Тафсир', `Tn:m:${n}`)]] });
const bcap = n => `<b>${SURAS[sura1(n)][0]}</b>\n${n ? `Страница ${n}, джуз ${Math.min(30, Math.floor((n - 1) / 20) + 1)}` : 'Первая страница'}`;
async function book(chat, id, n, edit) {
  if (n === undefined) n = await kv.get(`pg:${id}`) || 0;
  const fid = await kv.get(`im:${n}`), media = fid || `${SITE}mushaf/${n}.png`, rest = { chat_id: chat, reply_markup: bkeys(n) }; let m;
  try { m = edit ? await api.editMessageMedia({ ...rest, message_id: edit, media: { type: 'photo', media, caption: bcap(n), parse_mode: 'HTML' } }) : await api.sendPhoto({ ...rest, photo: media, caption: bcap(n), parse_mode: 'HTML' }); }
  catch (e) { if (/not modified/.test(String(e.description))) return true; console.error(String(e)); if (fid) await kv.delete(`im:${n}`); return false; }
  await kv.set(`pg:${id}`, n); const ph = m && m.photo && m.photo[m.photo.length - 1]; if (ph && !fid) await kv.set(`im:${n}`, ph.file_id);
  return true;
}
async function bnav(chat, mid, a, x, y) {
  const n = +x, R = [], G = []; let L;
  if (a === 'kj') L = JUZ.map((p, i) => btn(String(i + 1), `k:${p}`));
  else { const z = Math.max(0, Math.min(3, +y || 0)); L = SURAS.slice(z * 30, z * 30 + 30).map((q, i) => btn(`${z * 30 + i + 1}. ${q[0]}`, `k:${q[1]}`)); R.push([...(z ? [btn('‹ Раньше', `ks:${n}:${z - 1}`)] : []), ...(z < 3 ? [btn('Дальше ›', `ks:${n}:${z + 1}`)] : [])]); }
  while (L.length) G.push(L.splice(0, a === 'kj' ? 5 : 2));
  await api.editMessageReplyMarkup({ chat_id: chat, message_id: mid, reply_markup: a === 'kb' ? bkeys(n) : { inline_keyboard: [...G, ...R, [btn('‹ К странице', `kb:${n}`)]] } }).catch(() => {});
}

/* ---------- дуа, таджвид, 32 фарза, перевод и тафсир в чате ---------- */
const FILE = {}; // тексты лежат на сайте, бот берёт их один раз и помнит
async function file(f) { if (!FILE[f]) { const r = await fetch(`${SITE}quran/${f}.json`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Error(`${f} ${r.status}`); FILE[f] = await r.json(); } return FILE[f]; }
// Разметка уроков сайта: # подзаголовок, - список, ! крупно, ? вопрос | ответ, & рисунок, арабский | сура:аят | перевод.
function lesson(x) {
  // таблица правила в чате: по столбцу за раз
  x = String(x || '').replace(/(?:^=[#htfe] .*(?:\n|$))+/gm, m => { const R = m.trim().split('\n').map(l => [l[1], l.slice(3).split('|').map(c => c.trim())]), g = k => (R.find(q => q[0] === k) || [0, []])[1];
    return '# ' + (g('#')[0] || '') + '\n' + g('h').map((h, i) => `# ${h}\n${(g('t')[i] || '').replace(/\*\*/g, '')}\n${g('f')[i] || ''}\n${R.filter(q => q[0] === 'e' && q[1][i]).map(q => `- ${q[1][i].replace(/@(.+)$/, ' ($1)')}`).join('\n')}`).join('\n') + '\n'; });
  return String(x || '').split('\n').map(l => l.trim()).filter(Boolean).map(t => {
    const p = t.split('|').map(y => y.trim());
    if (t[0] === '#') return `\n<b>${esc(t.slice(1).trim())}</b>`; if (t[0] === '-') return `• ${esc(t.slice(1).trim())}`; if (t[0] === '!') return `<blockquote>${esc(t.slice(1).trim())}</blockquote>`; if (t[0] === '&') return '';
    if (t[0] === '?' && p.length > 1) return `❓ ${esc(p[0].slice(1).trim())}\n<tg-spoiler>${esc(p.slice(1).join(' '))}</tg-spoiler>`;
    if (p.length > 2 && /^\d+:\d+$/.test(p[1])) return `<blockquote>${esc(p[0])}</blockquote>${esc(p.slice(2).join(' '))} <i>(${p[1]})</i>`;
    return esc(t);
  }).filter(Boolean).join('\n').trim();
}
const cats = L => [...new Set(L.map(x => x.c || 'Разное'))];
async function les(chat, k, edit, c, i) {
  if (!await opened(k)) return say(chat, `<b>${LES[k]}</b>\n\nЭтот раздел скоро откроется, ин ша Аллах.`, null, edit);
  const L = (await file('drafts'))[k], C = cats(L), nm = LES[k], top = btn(`‹ ${nm.slice(nm.indexOf(' ') + 1)}`, `L:${k}`);
  if (i !== undefined) {
    const o = L[i]; if (!o) return les(chat, k, edit); const ci = C.indexOf(o.c || 'Разное'), S1 = L.map((x, q) => [x, q]).filter(([x]) => (x.c || 'Разное') === C[ci]).map(([, q]) => q), at = S1.indexOf(i);
    let t = `<b>${esc(o.h)}</b>\n\n`;
    if (k === 'd') { const X = o.x.trim().split('\n'), src = X.pop(), tr = 'tr' in o ? o.tr : (await file('dtr').catch(() => ({})))[o.r]; t += `<blockquote>${esc(o.r)}</blockquote>${tr ? `\n<i>${esc(tr)}</i>\n` : ''}\n${esc(X.join('\n').trim())}\n\n<i>${esc(src)}</i>`; } else t += lesson(o.x);
    return say(chat, t, [[...(at > 0 ? [btn('‹ Назад', `M:${k}:${S1[at - 1]}`)] : []), ...(at < S1.length - 1 ? [btn('Дальше ›', `M:${k}:${S1[at + 1]}`)] : [])].filter(Boolean), [btn('📑 К списку', `L:${k}:${ci}`), top]].filter(q => q.length), edit);
  }
  if (c !== undefined && C[c]) return say(chat, `<b>${nm}</b>\n${esc(C[c])}`, [...L.map((x, q) => [x, q]).filter(([x]) => (x.c || 'Разное') === C[c]).map(([x, q]) => [btn(x.h.length > 60 ? x.h.slice(0, 58) + '…' : x.h, `M:${k}:${q}`)]), [top]], edit);
  const G = C.map((x, q) => btn(x, `L:${k}:${q}`)), R = []; while (G.length) R.push(G.splice(0, 2));
  return say(chat, `<b>${nm}</b>\n\nВыберите тему.`, R, edit);
}
// Перевод (p) и тафсир (m) страницы Мусхафа. Текст QuranEnc.com не меняется, длинный делится на части.
async function trn(chat, id, k, n, part, edit) {
  n = Math.max(0, Math.min(LASTP, n)); const pg = (await file('pages')).p[n], A = [], seen = new Set();
  for (const l of pg) if (l[0] === 'w') for (const g of l[1]) { const q = `${g[0]}:${g[1]}`; if (!seen.has(q)) { seen.add(q); A.push([g[0], g[1]]); } }
  const D = {}; for (const s of new Set(A.map(a => a[0]))) D[s] = await file(`${k === 'p' ? 't' : 'm'}${s}`);
  const P = ['']; let last = 0;
  for (const [s, a] of A) { const t = k === 'p' ? D[s][a - 1][0] : D[s][a - 1], h = (s !== last ? `${P[P.length - 1] ? '\n' : ''}<b>${SURAS[s - 1][0]}</b>\n\n` : '') + `<b>${a}.</b> ${esc(t)}\n${k === 'm' ? '\n' : D[s][a - 1][1] ? `<i>${esc(D[s][a - 1][1])}</i>\n` : ''}`; last = s; if (P[P.length - 1] && P[P.length - 1].length + h.length > 3300) P.push(''); P[P.length - 1] += h; }
  const z = part < 0 ? P.length - 1 : Math.min(part, P.length - 1); await kv.set(`pg:${id}`, n);
  const nx = z + 1 < P.length ? `T:${k}:${n}:${z + 1}` : n < LASTP ? `T:${k}:${n + 1}:0` : '', pv = z ? `T:${k}:${n}:${z - 1}` : n ? `T:${k}:${n - 1}:-1` : '';
  return say(chat, `${k === 'p' ? '🌍 Перевод' : '💡 Тафсир'}, ${n ? `страница ${n}` : 'первая страница'}${P.length > 1 ? `, часть ${z + 1} из ${P.length}` : ''}\n\n${P[z].trim()}\n\n<i>${k === 'p' ? 'Центр переводов «Рувад»' : '«Аль-Мухтасар», Центр тафсира'}, QuranEnc.com</i>`, [[...(pv ? [btn('‹ Назад', pv)] : []), ...(nx ? [btn('Дальше ›', nx)] : [])], [btn('📑 Суры', `TS:${k}:${Math.floor(sura1(n) / 30)}`), btn(k === 'p' ? '💡 Тафсир' : '🌍 Перевод', `T:${k === 'p' ? 'm' : 'p'}:${n}:0`)], [btn('🕌 Открыть страницу', `kn:${n}`)]], edit);
}
async function tsur(chat, k, z, edit) {
  z = Math.max(0, Math.min(3, z || 0)); const L = SURAS.slice(z * 30, z * 30 + 30).map((q, i) => btn(`${z * 30 + i + 1}. ${q[0]}`, `T:${k}:${q[1]}:0`)), G = []; while (L.length) G.push(L.splice(0, 2));
  return say(chat, `<b>${k === 'p' ? '🌍 Перевод' : '💡 Тафсир'}</b>\n\nВыберите суру.`, [...G, [...(z ? [btn('‹ Раньше', `TS:${k}:${z - 1}`)] : []), ...(z < 3 ? [btn('Дальше ›', `TS:${k}:${z + 1}`)] : [])]], edit);
}
// Нажатия: L темы и список, M сам текст, T перевод и тафсир, TS суры, с буквой n новым сообщением
async function texts(chat, id, mid, a, x, y) {
  const [u, w] = y.split(':');
  if (a === 'L' && LES[x]) return les(chat, x, mid, y === '' ? undefined : +y);
  if (a === 'Ln' && LES[x]) return les(chat, x);
  if (a === 'M' && LES[x]) return les(chat, x, mid, undefined, +y);
  const k = x === 'm' ? 'm' : 'p'; if (a === 'TS') return tsur(chat, k, +u, mid);
  return trn(chat, id, k, +u || 0, +w || 0, a === 'T' ? mid : undefined);
}

/* ---------- общий хатм ---------- */
// В Рамадан группа вместе читает один Коран: каждый берёт джуз и отмечает, когда прочитал. Братья и сёстры отдельно, имён никто не видит.
const RAM = ['2027-02-07', '2027-03-10'], HOLD = 3; // первый таравих и конец месяца; через три дня невыполненный джуз снова свободен
const JUZ = [0, 21, 41, 61, 81, 101, 121, 141, 161, 181, 201, 221, 241, 261, 281, 301, 321, 341, 361, 381, 401, 421, 441, 461, 481, 501, 521, 541, 561, 581], KHATMDUA = 605;
const dayNo = d => Math.round(Date.parse(d) / 864e5), word = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
const hopen = async () => !!await kv.get('hatm') || now().date >= RAM[0] && now().date <= RAM[1];
async function hload(g) {
  const h = await kv.get(`h:${g}`) || { n: 1, j: {} }, t = dayNo(now().date);
  for (const k in h.j) if (!h.j[k].ok && t - h.j[k].t >= HOLD) delete h.j[k];
  return h;
}
async function hatm(chat, id, edit) {
  const u = await kv.get(`u:${id}`); if (!u) return say(chat, '<b>Общий хатм</b>\n\nОн открыт для учеников. Войдите в бота по ссылке, которую даёт учитель.', null, edit);
  const f = u.g !== 'm', who = f ? 'сёстры' : 'братья';
  if (!await hopen()) { const d = dayNo(RAM[0]) + 1 - dayNo(now().date), past = d < 0;
    return say(chat, past ? '<b>Общий хатм</b> 🌙\n\nРамадан завершился. Пусть Аллах примет ваше чтение! Следующий общий хатм, ин ша Аллах, в новом Рамадане.' : `<b>Общий хатм в Рамадан</b> 🌙\n\nВсе ${who} вместе прочитают один Коран:\n\n1. Вы берёте один джуз из тридцати.\n2. Читаете и нажимаете «${f ? 'Прочитала' : 'Прочитал'}».\n3. Когда закрыты все тридцать, всем приходит дуа хатма, и начинается новый хатм.\n\nДо Рамадана <b>${d} ${word(d, 'день', 'дня', 'дней')}</b>. Хатм откроется с первым таравихом, ин ша Аллах.`, null, edit); }
  const h = await hload(u.g), mine = Object.keys(h.j).find(k => h.j[k].id === id && !h.j[k].ok), ok = Object.values(h.j).filter(x => x.ok).length, rows = [];
  if (mine) rows.push([btn(`📖 Читать джуз ${mine}`, `kn:${JUZ[mine - 1]}`)], [btn(`✅ ${f ? 'Прочитала' : 'Прочитал'}`, `hd:${mine}`), btn('Вернуть джуз', `hf:${mine}`)]);
  for (let i = 1; i <= 30; i += 5) rows.push([0, 1, 2, 3, 4].map(k => { const n = i + k, x = h.j[n]; return btn(x ? x.ok ? '✅' : x.id === id ? `🌙 ${n}` : '⏳' : String(n), `h:${n}`); }));
  const bar = '🟩'.repeat(Math.floor(ok / 3)) + '⬜'.repeat(10 - Math.floor(ok / 3)), won = Object.values(h.j).filter(x => x.ok && x.id === id).length;
  return say(chat, `<b>Общий хатм №${h.n}</b> 🌙\nЧитают ${who}\n\n${bar}\nПрочитано: <b>${ok} из 30</b>${won ? `\nВаших джузов: ${won}` : ''}\n\n${mine ? `Ваш джуз: <b>${mine}</b>. Прочитайте его за три дня, потом он снова станет свободным.` : 'Нажмите на число, чтобы взять джуз.'}\n\n⏳ уже читают   ✅ прочитан`, rows, edit);
}
// Нажатия: h взять, hd прочитано, hf вернуть. Ответ: короткая подсказка.
async function hact(a, n, id) {
  const u = await kv.get(`u:${id}`); if (!u || !await hopen() || !(n >= 1 && n <= 30)) return '';
  const f = u.g !== 'm', h = await hload(u.g), x = h.j[n], mine = Object.keys(h.j).find(k => h.j[k].id === id && !h.j[k].ok);
  if (a === 'h') { if (x) return x.ok ? 'Этот джуз уже прочитан' : x.id === id ? 'Это ваш джуз' : 'Этот джуз уже читают'; if (mine) return `Сначала дочитайте джуз ${mine}`; h.j[n] = { id, t: dayNo(now().date) }; await kv.set(`h:${u.g}`, h); return `Джуз ${n} ваш. Бисмиллях!`; }
  if (!x || x.id !== id || x.ok) return '';
  if (a === 'hf') { delete h.j[n]; await kv.set(`h:${u.g}`, h); return 'Джуз снова свободен'; }
  x.ok = 1; if (Object.values(h.j).filter(y => y.ok).length < 30) { await kv.set(`h:${u.g}`, h); return 'Да примет Аллах!'; }
  await kv.set(`h:${u.g}`, { n: h.n + 1, j: {} });
  await broadcast({ k: 'card', img: 'koran', h: `Хатм №${h.n} завершён!`, x: `Альхамдулиллях! ${f ? 'Сёстры' : 'Братья'} вместе прочитали весь Коран, все тридцать джузов.\n\nСейчас время для дуа. Откройте дуа хатма и попросите за себя, за родителей и за всю умму.\n\nПусть Аллах примет от каждого!`, go: ['🤲 Открыть дуа хатма', `p-${KHATMDUA}`] }, u.g);
  return 'Хатм завершён! Альхамдулиллях!';
}

/* ---------- сообщения ---------- */
const nameOf = u => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Без имени';
export async function onMessage(m) {
  if (!m.chat || m.chat.type !== 'private' || !m.from) return;
  const chat = m.chat.id, id = m.from.id, text = (m.text || '').trim(), adm = await isAdmin(id);
  if (text.startsWith('/start')) {
    const p = text.split(/\s+/)[1] || '', key = p.slice(2);
    if (p.startsWith('t_') && !adm) { const k = `t:${key}`; if (key && await kv.get(k, { consistent: true })) { await kv.delete(k); await kv.set('admins', [...await admins(), { id, n: nameOf(m.from) }]); await hello(chat, 'Вы добавлены как учитель. Чтобы открыть своё меню, напишите слово «учитель».'); return; } }
    if (/^[wm]_/.test(p)) {
      const l = await kv.get('links'), g = p[0];
      if (l && key && l[g] === key) { await kv.set(`u:${id}`, { g, n: nameOf(m.from) }); await hello(chat, g === 'w' ? 'Рады видеть вас на уроках, сестра!' : 'Рады видеть вас на уроках, брат!', true); return; }
    }
    if (adm) await state.del(id); // учитель входит как все, его меню открывает только слово «учитель»
    return hello(chat, '', !!await kv.get(`u:${id}`));
  }
  if (text === '/stop') { await kv.delete(`u:${id}`); return say(chat, 'Напоминания больше не придут. Чтобы вернуть их, откройте ещё раз ссылку, которую дал учитель.', [[openBtn]]); }
  if (text === '/yarlyk' || text === HOMETXT) return home(chat);
  if (text === BOOKTXT || text === '/koran') { if (!await book(chat, id)) await say(chat, 'Страница не открылась. Нажмите ещё раз через минуту.'); return; }
  const sec = Object.keys(LES).find(k => LES[k] === text), oops = e => { console.error(String(e)); return say(chat, 'Не открылось. Нажмите ещё раз через минуту.'); };
  if (sec) return les(chat, sec).catch(oops);
  if (text === TRT || text === TFT) return trn(chat, id, text === TRT ? 'p' : 'm', await kv.get(`pg:${id}`) || 0, 0).catch(oops);
  if (text === JUMTXT || text === '/juma') { const u = await kv.get(`u:${id}`); return u ? sendContent(chat, await juma(u.g === 'm' ? 'm' : 'w')) : say(chat, 'Сунны пятницы', [[btn('🌸 Сёстрам', 'J:w'), btn('🌿 Братьям', 'J:m')]]); }
  if (text === DUATXT) return sendContent(chat, { k: 'dua' });
  if (text === HATM || text === '/hatm') return hatm(chat, id);
  if (/^\/?(uchitel|учитель)[.!]?$/i.test(text)) { // и без косой черты
    if (adm) return menu(chat);
    if ((await admins()).length) return say(chat, 'Это меню только для учителя.');
    await kv.set('admins', [{ id, n: nameOf(m.from), own: true }]); await kv.set(`u:${id}`, { g: 'w', n: nameOf(m.from) }); await seed(); await links(chat);
    await say(chat, '<b>Вы хозяйка бота</b>\n\nГотовые напоминания уже включены: утром в 08:00 и вечером. Прочитайте их в разделе «Напоминания», там же можно изменить. Учителя добавьте в разделе «Учителя».'); return menu(chat);
  }
  const s = adm && await state.get(id);
  if (!s) return say(chat, 'Я присылаю напоминания и открываю уроки. Чтобы спросить учителя, откройте уроки и нажмите «Написать».', [[openBtn], [homeBtn]]);
  if (s.w === 'time') {
    const r = /^([01]?\d|2[0-3])[:. ]([0-5]\d)$/.exec(text); if (!r) return say(chat, 'Напишите время так: <b>20:30</b>');
    return setTime(chat, id, s.id, `${r[1].padStart(2, '0')}:${r[2]}`);
  }
  if (s.w === 'text') {
    const c = content(m); if (!c) return say(chat, 'Такое сообщение отправить не получится. Пришлите текст, голосовое, фото, видео или файл.');
    if (c.k === 'card' && text.length > 3500) return say(chat, 'Слишком длинно. Сократите до 3500 знаков.');
    if (s.id !== 'n') { const k = `b:${s.id}`, b = await kv.get(k, { consistent: true }); await state.del(id); if (!b) return list(chat); if (c.k === 'card' && b.c.img) c.img = b.c.img; await kv.set(k, { ...b, c }); await sendContent(chat, c); return one(chat, s.id); }
    await state.set(id, { w: 'draft', c }); return c.k === 'card' ? askPic(chat, 'n') : askWho(chat, 'n');
  }
  return menu(chat);
}
function content(m) {
  if (m.text) { const [h, ...r] = m.text.trim().split('\n'), x = r.join('\n').trim(); return x && h.length <= 70 ? { k: 'card', h, x } : { k: 'card', h: '', x: m.text.trim() }; }
  const cap = m.caption ? { x: m.caption, e: m.caption_entities || [] } : {};
  if (m.photo) return { k: 'photo', f: m.photo[m.photo.length - 1].file_id, ...cap };
  for (const k of ['voice', 'audio', 'video', 'document', 'video_note']) if (m[k]) return { k, f: m[k].file_id, ...(k === 'video_note' ? {} : cap) };
  return null;
}
const hello = async (chat, extra, member) => { await api.sendPhoto({ chat_id: chat, photo: `${IMG}urok.jpg`, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[openBtn], [homeBtn]] }, caption: `<b>Ассаляму алейкум ва рахматуллахи ва баракятух!</b> 🌿\n\n${extra ? esc(extra) + '\n\n' : ''}Здесь мы читаем Коран аят за аятом, вслед за голосом учителя.\n\n🌸 Умерова Лейля Руштиевна, для сестёр\n🌿 Умеров Эмир-Асан Сабриевич, для братьев\n\n${member ? 'Каждый день сюда будут приходить напоминания, а в пятницу сунны этого дня. Отключить: /stop\n\n' : ''}🔑 Код для входа даёт учитель.\n\n<i>Да облегчит Аллах ваш путь к Корану!</i>` }); await keys(chat); };

async function setTime(chat, me, id, t, edit) {
  const n = now();
  if (id === 'n') {
    const s = await state.get(me); if (!s || !s.c) return menu(chat, edit); await state.del(me);
    const nid = Date.now().toString(36), due = (s.d === null || s.d === n.day) && mins(t) <= n.min; await kv.set(`b:${nid}`, { c: s.c, g: s.g, d: s.d, t, on: true, last: due ? n.date : '' }); return one(chat, nid, edit);
  }
  const k = `b:${id}`, b = await kv.get(k, { consistent: true }), s = await state.get(me); await state.del(me); if (!b) return list(chat, edit);
  const d = s && 'd' in s ? s.d : b.d; await kv.set(k, { ...b, sun: 0, d, t, last: (d === null || d === n.day) && mins(t) <= n.min ? n.date : '' }); return one(chat, id, edit);
}

/* ---------- кнопки ---------- */
export async function onButton(q) {
  const id = q.from.id, chat = q.message && q.message.chat.id, mid = q.message && q.message.message_id, [a, x, ...rest] = (q.data || '').split(':'), y = rest.join(':');
  const done = t => api.answerCallbackQuery({ callback_query_id: q.id, ...(t ? { text: t } : {}) }).catch(() => {});
  if (a === 'home' && chat) { await done(); return home(chat, HOME[x] ? x : ''); }
  if (chat && a === 'k' && +x >= 0 && +x <= LASTP) return done(await book(chat, id, +x, mid) ? '' : 'Не открылось, нажмите ещё раз');
  if (chat && /^(Ln?|M|Tn?|TS)$/.test(a)) { await done(); return texts(chat, id, mid, a, x, y).catch(e => { console.error(String(e)); return say(chat, 'Не открылось. Нажмите ещё раз через минуту.'); }); }
  if (chat && a === 'J') { await done(); await sendContent(chat, await juma(x === 'm' ? 'm' : 'w')); return; }
  if (chat && a === 'kn' && +x >= 0 && +x <= LASTP) { await done(); await book(chat, id, +x); return; }
  if (chat && /^k[bjs]$/.test(a)) { await done(); return bnav(chat, mid, a, x, y); }
  if (chat && (a === 'h' || a === 'hd' || a === 'hf')) { await done(await hact(a, +x, id)); return hatm(chat, id, mid); }
  if (!chat || !await isAdmin(id)) return done('Это меню только для учителя');
  const get = () => kv.get(`b:${x}`, { consistent: true });
  if (a === 'menu') { await state.del(id); await done(); return menu(chat, mid); }
  if (a === 'hatm') { const on = await kv.get('hatm'); if (on) await kv.delete('hatm'); else await kv.set('hatm', 1); await done(on ? 'Хатм откроется сам в Рамадан' : 'Хатм открыт для учеников'); return menu(chat, mid); }
  if (a === 'me') {
    if (x === '0') { await kv.delete(`u:${id}`); await done('Больше не приходит'); return menu(chat, mid); }
    if (x === 'w' || x === 'm') { await kv.set(`u:${id}`, { g: x, n: nameOf(q.from) }); await done('Готово, будет приходить и вам'); return menu(chat, mid); }
    await done(); return say(chat, 'Какие напоминания присылать вам?', [[btn('🌸 Как сёстрам', 'me:w'), btn('🌿 Как братьям', 'me:m')], back], mid);
  }
  if (a === 'list') { await state.del(id); await done(); return list(chat, mid); }
  if (a === 'links') { await done(); return links(chat, mid); }
  if (a === 'relink') { await kv.delete('links'); await done('Старые ссылки больше не работают'); return links(chat, mid); }
  if (a === 'users') { await done(); return users(chat, mid); }
  if (a === 'staff') { await done(); return staff(chat, id, mid); }
  if (a === 'invite' || a === 'unst') {
    const A = await admins(); if (!(A.find(z => z.id === id) || {}).own) return done('Это может только хозяйка бота'); await done();
    if (a === 'unst') { await kv.set('admins', A.filter(z => z.own || z.id !== +x)); return staff(chat, id, mid); }
    const t = rnd(); await kv.set(`t:${t}`, 1, { ttl: 172800 }); return say(chat, `Отправьте учителю эту ссылку лично. Она сработает один раз, в течение двух дней.\n\nhttps://t.me/${NAME}?start=t_${t}`, [back], mid);
  }
  if (a === 'new') { await state.set(id, { w: 'text', id: 'n' }); await done(); return say(chat, '<b>Новая рассылка</b>\n\nПришлите текст, голосовое, фото, видео или файл.\n\nЕсли это текст, первую строку я сделаю заголовком и всё красиво оформлю.', [back], mid); }
  if (a === 'allon') { for await (const [k, b] of all('b:')) if (!b.on) { const n = now(); await kv.set(k, { ...b, on: true, last: (b.d === null || b.d === n.day) && mins(b.t) <= n.min ? n.date : '' }); } await done('Все включены'); return list(chat, mid); }
  if (a === 'b') { await state.del(id); await done(); return one(chat, x, mid); }
  if (a === 'on') { const b = await get(), n = now(); if (b) await kv.set(`b:${x}`, { ...b, on: !b.on, last: !b.on && (b.d === null || b.d === n.day) && mins(b.t) <= n.min ? n.date : b.last }); await done(b && !b.on ? 'Включено' : 'Остановлено'); return one(chat, x, mid); }
  if (a === 'see') { const b = await get(); await done(); return b && sendContent(chat, b.c); }
  if (a === 'e') { await state.set(id, { w: 'text', id: x }); await done(); return say(chat, 'Пришлите новый текст, голосовое или фото. Оно заменит старое.\n\nПервая строка станет заголовком.', [[btn('‹ Назад', `b:${x}`)]], mid); }
  if (a === 'p') { await done(); return askPic(chat, x, mid); }
  if (a === 'ed') { await done(); return askDay(chat, x, mid); }
  if (a === 'eg') { await done(); return askWho(chat, x, mid); }
  if (a === 'del') { await done(); return say(chat, 'Точно удалить?', [[btn('Да, удалить', `del2:${x}`), btn('Нет', `b:${x}`)]], mid); }
  if (a === 'del2') { await kv.delete(`b:${x}`); await done('Удалено'); return list(chat, mid); }
  // шаги новой рассылки и правки: x = 'n' для новой
  const s = await state.get(id);
  if (x === 'n' || a === 'now') { if (!s || !s.c) { await done('Начните заново'); return menu(chat, mid); } }
  if (a === 'i') { await done(); const img = y === '-' ? '' : y; if (x === 'n') { await state.set(id, { ...s, c: { ...s.c, img } }); return askWho(chat, 'n', mid); } const b = await get(); if (b && b.c.k !== 'card') return one(chat, x, mid); if (b) await kv.set(`b:${x}`, { ...b, c: { ...b.c, img } }); return one(chat, x, mid); }
  if (a === 'g') { await done(); if (x === 'n') { await state.set(id, { ...s, g: y }); await sendContent(chat, s.c); return askDay(chat, 'n'); } const b = await get(); if (b) await kv.set(`b:${x}`, { ...b, g: y }); return one(chat, x, mid); }
  if (a === 'd') { await done(); await state.set(id, { ...(x === 'n' ? s : {}), w: 'time', id: x, d: y === 'x' ? null : +y }); return askTime(chat, x, mid); }
  if (a === 't') { await done(); return setTime(chat, id, x, y, mid); }
  if (a === 'now') { await state.del(id); await done('Отправляю'); await say(chat, `Отправляю ${WHO[s.g]}…`, null, mid); return broadcast(s.c, s.g, chat); }
  return done();
}
