'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app'), bar = $('#bar'), sheet = $('#sheet');
const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  back: I('<path d="M15 5l-7 7 7 7"/>'), close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  play: I('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'), pause: I('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),
  prev: I('<path d="M18 6l-8 6 8 6zM6 6v12" fill="currentColor"/>'), next: I('<path d="M6 6l8 6-8 6zM18 6v12" fill="currentColor"/>')
};
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
const ayat = n => `${n} ${plural(n, 'аят', 'аята', 'аятов')}`;
const mem = { get(k, d) { try { return localStorage.getItem('q.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('q.' + k, v); } catch {} } };

let S = {}, IDX = [], text = {}, filter = 'all', find = '';

const api = (a, body, q = '') => BACK.api(a, body, q);
let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3500); }
const PRV = LNG.ses(); // учитель смотрит приложение глазами ученика на другом языке
const editor = () => S.role === 'editor' && !PRV;
// Аузу хранится как 1-0 и звучит перед каждой сурой. Бисмиллях без своей записи берётся из Фатихи, 1-1.
const akey = (s, a, k = '') => k || a > 0 ? `${s}-${a}${k}` : a < 0 ? '1-0' : s === 1 || s === 9 ? '' : S.audio[`${s}-0`] ? `${s}-0` : '1-1';
// Мужской голос для чтения берётся по ссылке, аят за аятом. Своя запись мужчины, если она поставлена на аят, важнее.
// Сейчас читает Мухаммад Айюб: Комплекс короля Фахда в Медине открыл записи своих чтецов для сайтов.
// Мишари Рашид: name 'Мишари Рашид аль-Афаси', short 'Мишари Рашид', site 'https://www.alafasy.co', папка Alafasy_64kbps. Ставить только с разрешения Alafasy Berhad.
const QARI = { on: true, name: 'шейх Мухаммад Айюб, записи Комплекса короля Фахда', short: 'Мухаммад Айюб', site: 'https://qurancomplex.gov.sa', base: 'https://everyayah.com/data/Muhammad_Ayyoub_64kbps/' };
const qari = q => { const m = QARI.on && S.g === 'm' && !S.audio[q] && /^(\d+)-([1-9]\d*)$/.exec(q); return m ? `${QARI.base}${m[1].padStart(3, 0)}${m[2].padStart(3, 0)}.mp3` : ''; };
const has = (s, a, k = '') => { const q = akey(s, a, k); return !!S.audio[q] || !!qari(q); }; // k: '' чтение, t тафсир, p перевод, j z d v папки
const hasBism = s => s !== 1 && s !== 9;
const kinds = (s, k) => ((S.kinds || {})[s] || '').includes(k) || Object.keys(S.audio).some(x => x.startsWith(s + '-') && x.endsWith(k));
function voiced(s) { let n = 0; for (let a = 1; a <= IDX[s - 1][2]; a++) if (has(s, a)) n++; return n; }

/* ---------- почерк ---------- */
// Буквы взяты из Мусхафа учительницы. Каждое слово хранится как набор [знак, x, y, размер, красный]
// в тысячных долях от размера буквы, а строки переносятся по ширине экрана.
const HAND = {}; let GL = null; const shapes = [];
async function loadHand(s) {
  const j = async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.json(); };
  const [g, h] = await Promise.all([GL || j('quran/g.json'), HAND[s] || j(`quran/h${s}.json`)]);
  GL = g; HAND[s] = h;
}
const wordsOf = (s, a) => a < 0 ? GL && GL.z && (a === -2 ? [...GL.z, ...GL.b] : GL.z) : a ? HAND[s] && HAND[s][a - 1] : GL && GL.b;
function layout(c) {
  const ws = wordsOf(+c.dataset.s, +c.dataset.v), W = c.parentElement.clientWidth, em = parseFloat(getComputedStyle(c.parentElement).fontSize) * 1.12, sp = .2 * em;
  if (!ws || !W) return;
  const wd = w => w[0] / 1000 * em, max = W - em * .16;
  const brk = m => { const L = [[]]; let x = 0; for (const w of ws) { if (x && x + wd(w) > m) { L.push([]); x = 0; } L[L.length - 1].push(w); x += wd(w) + sp; } return L; };
  // Ровные строки: ищем самую узкую ширину при том же числе строк, потом слегка раздвигаем слова.
  let lo = 0, hi = max; const n = brk(max).length;
  for (let i = 0; i < 12 && n > 1; i++) { const m = (lo + hi) / 2; if (brk(m).length > n) lo = m; else hi = m; }
  const rows = brk(hi), len = r => r.reduce((t, w) => t + wd(w), 0) + sp * (r.length - 1), full = n > 1 ? Math.min(max, Math.max(...rows.map(len)) * 1.12) : 0;
  const lines = rows.map(r => { const add = r.length > 1 ? (full - len(r)) / (r.length - 1) : 0, gap = sp + (add > 0 && add < em * .85 ? add : 0); let x = 0; return r.map(w => { const q = [x, w]; x += wd(w) + gap; return q; }); });
  c.L = lines; c.em = em; c.W = W; c.mid = +c.dataset.v <= 0 || !!c.closest('.abx,.rtb');
  c.style.cssText = `display:block;width:${W}px;height:${Math.round(lines.length * em * 1.85 + em * .25)}px`;
  c.width = c.height = 0;
}
// Слово, которое звучит сейчас: сура, аят, номер слова в почерке.
const now = { s: 0, a: -9, i: -1 }, LIT = '#bfe6e6', INK2 = '#0c5a78';
function draw(c) {
  if (!c.L) return;
  const d = Math.min(devicePixelRatio || 1, 3), H = parseFloat(c.style.height), em = c.em;
  c.width = c.W * d; c.height = H * d;
  const g = c.getContext('2d'), st = getComputedStyle(document.documentElement), ink = st.getPropertyValue('--ink'), red = st.getPropertyValue('--red');
  const hid = +c.dataset.h || 1e9; let num = -1; const cur = c.isConnected && now.i >= 0 && +c.dataset.s === now.s && +c.dataset.v === now.a && c.closest('.a.on') ? now.i : -1; c.lit = cur >= 0;
  c.L.forEach((ln, i) => {
    const y = em * (1.25 + i * 1.85), last = ln[ln.length - 1], full = last[0] + last[1][0] / 1000 * em, off = c.mid ? (c.W - full) / 2 : em * .06;
    for (const [j, [x, w]] of ln.entries()) {
      const lit = ++num === cur; if (lit) { const wd = w[0] / 1000 * em, X = c.W - off - x - wd; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = LIT; g.beginPath(); g.roundRect ? g.roundRect(X - em * .1, y - em * 1.12, wd + em * .2, em * 1.68, em * .22) : g.rect(X - em * .1, y - em * 1.12, wd + em * .2, em * 1.68); g.fill(); }
      if (num >= hid) { // спрятанное слово: видна только его ширина
        g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = lit ? '#0c6b78' : '#e8cf97'; g.beginPath();
        const wd = w[0] / 1000 * em, X = c.W - off - x - wd; g.roundRect ? g.roundRect(X, y - em * .42, wd, em * .5, em * .12) : g.rect(X, y - em * .42, wd, em * .5); g.fill(); continue;
      }
      const left = c.W - off - x - w[0] / 1000 * em;
      for (const [id, gx, gy, k, r] of w[1]) {
        const z = k / 1000 * em / 1000 * d;
        g.setTransform(z, 0, 0, -z, (left + gx / 1000 * em) * d, (y - gy / 1000 * em) * d);
        g.fillStyle = lit ? INK2 : r ? red : ink;
        g.fill(shapes[id] = shapes[id] || new Path2D(GL.g[id]));
      }
    }
  });
}
// Рисуются только аяты рядом с экраном, чтобы длинные суры не тормозили телефон.
const eye = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) draw(e.target); else e.target.width = e.target.height = 0; }), { rootMargin: '900px 0px' });
function paint(root) { eye.takeRecords(); root.querySelectorAll('canvas[data-v]').forEach(c => { eye.unobserve(c); layout(c); eye.observe(c); }); }
const lineOf = (s, a) => a > 0 ? text[s][a - 1] : a ? ISTI + (a === -2 ? ' ' + BISM : '') : BISM;
const ayah = (s, a) => wordsOf(s, a) ? `<canvas data-s="${s}" data-v="${a}" role="img" aria-label="${esc(lineOf(s, a))}"></canvas>` : lafz(lineOf(s, a));
let rw = innerWidth;
addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; paint(document); if ($('#leafs')) book(bk); } });

/* ---------- вход и первая настройка ---------- */
// Заставка в духе рукописного Мусхафа: синий фон, вьющийся стебель, цветы, золотой картуш.
function orn(inner) {
  const fl = (x, y, r, c, k = '#f4dfae') => Array.from({ length: 6 }, (_, i) => `<circle cx="${x}" cy="${y - r}" r="${r * .62}" transform="rotate(${i * 60} ${x} ${y})" fill="${c}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${r * .6}" fill="${k}"/>`;
  const leaf = (x, y, a, c) => `<path d="M0 0C3-7 10-8 15-3 11 3 4 4 0 0z" transform="translate(${x} ${y}) rotate(${a})" fill="${c}"/>`;
  let arc = ''; for (let x = 0; x < 18; x++) arc += `<circle cx="${10 + x * 20}" cy="0" r="8"/><circle cx="${10 + x * 20}" cy="104" r="8"/>`;
  const side = `<path d="M8 86C30 92 44 74 34 60S8 48 18 32 48 14 58 26M34 60C48 62 58 74 50 88M18 32C10 26 8 18 14 12" fill="none" stroke="#c9a766" stroke-width="1.6"/>
    ${leaf(28, 88, -30, '#3cb3bd')}${leaf(40, 66, 20, '#3cb3bd')}${leaf(12, 46, 200, '#3cb3bd')}${leaf(40, 20, -40, '#3cb3bd')}${leaf(52, 78, 60, '#c0283f')}${leaf(20, 30, 10, '#c0283f')}
    ${fl(34, 46, 6, '#e8607a')}${fl(16, 72, 4.5, '#f0a7b2', '#c0283f')}${fl(54, 38, 4.5, '#f0a7b2', '#c0283f')}${fl(16, 18, 4, '#e8607a')}${fl(50, 88, 4, '#e8607a')}`;
  return `<div class="orn"><svg viewBox="0 0 360 104" aria-hidden="true"><rect width="360" height="104" fill="#1d4577"/><g fill="#c0283f">${arc}</g>${side}<g transform="translate(360 0) scale(-1 1)">${side}</g>
    <path d="M92 18H268C270 27 279 31 288 31 287 43 293 49 302 52 293 55 287 61 288 73 279 73 270 77 268 86H92C90 77 81 73 72 73 73 61 67 55 58 52 67 49 73 43 72 31 81 31 90 27 92 18z" fill="#6b5738" stroke="#f0d79c" stroke-width="1.8"/><rect x="1.5" y="1.5" width="357" height="101" fill="none" stroke="#816c4c" stroke-width="3"/></svg><div>${inner}</div></div>`;
}
const SUB = 'Аят за аятом', TITLE = '<span class="ar big" lang="ar">دُرُوسُ الْقُرْآنِ</span>';
// Имя Аллаха красным, как в печатном Мусхафе.
const lafz = t => t.split(' ').map(w => /^[وفبتلٱاأءآ]*لله(م)?$/.test(w.replace(/[^ء-غف-يٱ]/g, '')) ? `<span class="lf">${w}</span>` : w).join(' ');
const ISTI = 'أَعُوذُ بِٱللَّهِ مِنَ ٱلشَّيۡطَٰنِ ٱلرَّجِيمِ';
const BISM = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
function gate() {
  stop();
  app.innerHTML = `<div class="gate"><div class="page">${orn(TITLE)}<form><h1>${esc(S.title)}</h1><p class="under">${SUB}</p>
    <label for="code">Введите ваш код</label><input id="code" name="code" autocomplete="current-password" autocapitalize="none" spellcheck="false" maxlength="40" required>
    <button class="btn">Войти</button><p class="err" role="alert"></p>${BACK.known() ? '' : '<button type="button" class="t2" id="dev">Я учитель</button>'}${BACK.hint || ''}</form>${foot()}</div></div>`;
  submit($('form'), async f => { S = await api('login', { code: f.code.value.trim() }); route(); });
  const d = $('#dev'); if (d) d.onclick = () => keyForm(false);
}
// Первая настройка сайта или подключение ещё одного телефона учителя.
function keyForm(isNew) {
  app.innerHTML = `<div class="gate setup"><div class="page"><form><h1>${isNew ? 'Первая настройка' : 'Телефон учителя'}</h1><p>${isNew ? 'Это окно откроется один раз. Запишите оба кода.' : 'Подключите телефон один раз, дальше только пин-код.'}</p>
    ${isNew ? '<label for="st">Название сайта</label><input id="st" name="title" maxlength="60" value="Уроки Корана" required>' : ''}
    <label for="sc">${isNew ? 'Для женщин' : 'Код для женщин'}<small>${isNew ? 'Код от 8 знаков' : 'По нему входят ученицы'}</small></label><input id="sc" name="code" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" required>
    ${isNew ? '<label for="sm">Для мужчин<small>Код от 8 знаков</small></label><input id="sm" name="codeM" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false">' : ''}
    <label for="sp">Пин-код учителя<small>От 6 цифр</small></label><input id="sp" name="pin" inputmode="numeric" maxlength="12" autocomplete="off" required>
    <label for="sk">Ключ GitHub<small>Начинается с github_pat_</small></label><input id="sk" name="token" type="password" autocomplete="off" required>
    <button class="btn">Готово</button><p class="err" role="alert"></p>${isNew ? '' : '<button type="button" class="t2" id="bk">Назад</button>'}${BACK.hint || ''}</form></div></div>`;
  submit($('form'), async f => { S = await api(isNew ? 'setup' : 'device', { title: f.title ? f.title.value : '', pin: f.pin.value.trim(), code: f.code.value.trim(), codeM: f.codeM ? f.codeM.value.trim() : '', token: f.token.value }); route(); });
  const b = $('#bk'); if (b) b.onclick = gate;
}
function submit(f, fn) {
  f.onsubmit = async e => {
    e.preventDefault();
    const b = f.querySelector('.btn:not([type=button])'), er = f.querySelector('.err');
    er.textContent = ''; b.disabled = true;
    try { await fn(f.elements); } catch (x) { er.textContent = x.message; }
    b.disabled = false;
  };
}

/* ---------- список сур ---------- */
// Главная: урок, книга и полка. Список сур открывается как отдельная книга: #b-read, #b-t, #b-p, #b-ez.
function home() {
  const lst = (location.hash.match(/^#b-(read|t|p|ez)$/) || [])[1]; tab = lst || 'read';
  document.title = (lst ? TABS[lst] + ' · ' : '') + S.title;
  const all = QARI.on && S.g === 'm' ? 6236 : Object.keys(S.audio).filter(k => /-[1-9]\d*$/.test(k)).length, ed = editor();
  // Свежие аяты: последние записи, собранные по сурам.
  const fresh = [], seen = {};
  Object.entries(S.audio).filter(([k]) => /-[1-9]\d*$/.test(k)).sort((a, b) => b[1][0] - a[1][0]).slice(0, 40).forEach(([k]) => {
    const [s, a] = k.split('-').map(Number);
    if (!a) return;
    if (!seen[s]) { if (fresh.length === 3) return; fresh.push(seen[s] = { s, a: [] }); }
    seen[s].a.push(a);
  });
  const last = mem.get('last', '').split('-').map(Number);
  const few = IDX.filter((x, i) => voiced(i + 1)).length, seek = ed || tab === 't' || tab === 'p' || few > 7;
  app.innerHTML = lst ? `<div class="sura"><header class="top"><div class="in row"><button class="ic" id="back" aria-label="На главную">${IC.back}</button><div><h1>${TABS[tab]}</h1></div><span class="ic"></span></div></header>
    <main class="lst">${ed ? tabs(tab, 2) : ''}${!ed && tab === 'ez' ? '<div id="rpt"></div>' : ''}${tab === 'read' && last[1] && has(last[0], last[1]) ? `<h2>Продолжить</h2><div class="fresh"><button data-s="${last[0]}" data-a="${last[1]}"><b>${IDX[last[0] - 1][0]}</b><span>аят ${last[1]}</span></button></div>` : ''}${tab === 'read' && fresh.length && few > 2 ? `<h2>Новые аяты</h2><div class="fresh">${fresh.map(f => { f.a.sort((x, y) => x - y); return `<button data-s="${f.s}" data-a="${f.a[0]}"><b>${IDX[f.s - 1][0]}</b><span>${f.a.length > 1 ? `${ayat(f.a.length)}, с ${f.a[0]}-го` : `аят ${f.a[0]}`}</span></button>`; }).join('')}</div>` : ''}
    ${last[1] && tab === 'read' && !ed || fresh.length && few > 2 && tab === 'read' ? '<h2>Все суры</h2>' : ''}<input id="find" type="search" ${seek ? '' : 'hidden'} placeholder="Название или номер" aria-label="Найти суру" value="${esc(find)}">${ed && tab === 'read' ? `<div class="chips">${[['all', 'Все'], ['part', 'Начатые'], ['full', 'Готовые']].map(([k, n]) => `<button data-f="${k}" aria-pressed="${filter === k}">${n}</button>`).join('')}</div>` : ''}
    <ul class="suras"></ul></main></div>` : `<div class="crown">${orn(TITLE)}</div>${ed ? `<header class="top"><div class="in"><div class="row"><h1>${esc(S.title)}</h1><span class="rt">${bell()}<button class="link" id="menu">Настройки</button></span></div>
    <p class="sum">Озвучено ${all} из 6236 аятов</p>
    <div class="meter"><i style="width:${all ? Math.max(1, all / 62.36) : 0}%"></i></div></div></header>` : ''}
  <main class="hm">${ed ? '' : '<div class="hi"><span>Ассаляму алейкум!</span><span class="rt">' + minis() + bell() + '<button class="link" id="menu">Выйти</button></span></div>'}
    <div id="today"></div>${ed ? '' : '<div id="rpt"></div>'}<div class="duo${ed ? ' two' : ''}">${ed ? '<button class="bookc" id="kab"><svg viewBox="0 0 60 46" aria-hidden="true"><rect x="8" y="4" width="44" height="38" rx="6" fill="#fef6d8" stroke="#816c4c" stroke-width="2.5"/><path d="M8 15h44M8 24h44M8 33h44M24 4v38M34 15v27M43 15v27" stroke="#816c4c" stroke-width="1.8"/></svg><span><b>Ученики</b><small>Оценки и табель</small></span></button>' : ''}<button class="bookc" id="obook"><svg viewBox="0 0 60 46" aria-hidden="true"><path d="M30 8C22 2 11 2 3 5v33c8-3 19-3 27 3 8-6 19-6 27-3V5C49 2 38 2 30 8z" fill="#fef6d8" stroke="#816c4c" stroke-width="2.5"/><path d="M30 8v33" stroke="#816c4c" stroke-width="2"/><path d="M36 13c5-2 10-2 15-1M36 20c5-2 10-2 15-1M36 27c5-2 10-2 15-1M9 12c5-1 10-1 15 1M9 19c5-1 10-1 15 1M9 26c5-1 10-1 15 1" stroke="#b59c6c" stroke-width="2" fill="none"/></svg><span><b>Коран книгой</b><small>${+mem.get('page', 0) ? `Дальше: ${pageName(+mem.get('page', 0))}` : 'С переводом'}</small></span></button></div>
    ${shelf()}${lks()}</main>`;
  if (lst) $('#back').onclick = () => { location.hash = ''; };
  const nt = tab === 't' || tab === 'p', okT = () => true;
  const sub = (s, x, n) => nt ? ayat(x[2]) : tab === 'ez' ? `выучено ${x[2] && [...EZ].filter(k => k.startsWith(s + '-')).length} из ${ed ? x[2] : n}` : '';
  const list = () => {
    const q = find.trim().toLowerCase().replace(/ё/g, 'е');
    const rows = IDX.map((x, i) => ({ s: i + 1, x, n: voiced(i + 1) })).filter(r =>
      (nt ? ed || okT(r.s) : tab === 'ez' ? r.n || ed : ed ? filter === 'all' || filter === 'part' && r.n && r.n < r.x[2] || filter === 'full' && r.n === r.x[2] : r.n) &&
      (!q || String(r.s) === q || [r.x[0], LNG.t(r.x[0])].some(w => w.toLowerCase().normalize('NFD').replace(/[- '\u0300-\u036f]/g, '').replace(/ı/g, 'i').includes(q.normalize('NFD').replace(/[- '\u0300-\u036f]/g, '').replace(/ı/g, 'i')))));
    $('.suras').innerHTML = rows.map(({ s, x, n }) => `<li><button data-s="${s}"><span class="num ${n === x[2] ? 'full' : ''}">${s}</span><span><b>${x[0]}</b><small>${sub(s, x, n) || (n === x[2] ? `${ayat(n)}, вся сура` : n || !ed ? `${n} из ${x[2]} ${plural(x[2], 'аята', 'аятов', 'аятов')}` : ayat(x[2]))}</small></span><span class="ar" lang="ar">${x[1]}</span></button></li>`).join('')
      || `<li class="empty">${q ? 'Такой суры в списке нет.' : ed ? 'Здесь пока пусто.' : nt ? `${TABS[tab]} скоро появится, ин ша Аллах.` : 'Первые аяты скоро появятся. Загляните позже, ин ша Аллах.'}</li>`;
  };
  if (lst) list();
  if (lst) $('#find').oninput = e => { find = e.target.value; list(); };
  if ($('#obook')) $('#obook').onclick = () => { location.hash = 'p-' + (+mem.get('page', 0) || 0); };
  rvw = null; if (!lst) { today(); pushSync(); notes(0).then(zBook, () => {}); } rpCard();
  if ($('#kab')) $('#kab').onclick = () => { location.hash = 'u'; };
  if ($('#menu')) $('#menu').onclick = () => ed ? settings() : logout();
  $('main').onclick = e => {
    const f = e.target.closest('[data-f]'), b = e.target.closest('[data-s]');
    if (f) { filter = f.dataset.f; document.querySelectorAll('.chips button').forEach(x => x.setAttribute('aria-pressed', x === f)); list(); }
    if (b) { jump = b.dataset.a ? +b.dataset.a : 0; if (jump) tab = 'read'; location.hash = 's-' + b.dataset.s; }
  };
}
async function logout() { if (PRV) { LNG.ses(''); location.hash = 'lang-' + PRV; location.reload(); return; } try { await api('logout', {}); } catch {} S.role = ''; mem.set('last', ''); location.hash = ''; route(); }

/* ---------- сура ---------- */
let jump = 0, cur = 0, tab = 'read', open = new Set, ezS = 0, ezA = 0, pk = {}; // pk: сколько слов спрятанного аята уже подсмотрели. ezS: сура, где страница заучивания уже открыта, ezA: выбранный аят
const TABS = { read: 'Чтение', t: 'Тафсир', j: 'Таджвид', ez: 'Заучивание', p: 'Перевод', z: 'Задания', d: 'Дуа', f: '32 фарза', v: 'Вопросы', m: 'Материалы', b: 'Библиотека' }, NOTES = {};
const EZ = (() => { try { return new Set(JSON.parse(mem.get('ez', '[]'))); } catch { return new Set; } })();
async function sura(s) {
  if (!text[s]) {
    app.innerHTML = '<p class="wait">Открываю суру…</p>';
    try { const r = await fetch(`quran/${s}.json`); if (!r.ok) throw 0; text[s] = await r.json(); }
    catch { app.innerHTML = '<p class="wait">Сура не загрузилась. Проверьте интернет и обновите страницу.</p>'; return; }
    if (location.hash !== '#s-' + s) return;
  }
  if (!HAND[s] || !GL) { try { await loadHand(s); } catch {} if (location.hash !== '#s-' + s) return; } // без почерка сура откроется обычным шрифтом
  cur = s;
  document.title = `${IDX[s - 1][0]} · ${S.title}`;
  app.innerHTML = `<div class="sura"><header class="top"><div class="in row"><button class="ic" id="back" aria-label="К списку сур">${IC.back}</button><div><h1>${IDX[s - 1][0]}</h1><p class="sum" id="cnt"></p></div><span class="ic"></span></div></header>
    <main>${tabs(tab, 1)}<div class="tools"></div>
    <div class="page">${orn(`<span class="ar big" lang="ar">سُورَةُ ${IDX[s - 1][1]}</span>`)}<div id="list"></div></div><div class="nav"></div></main></div>`;
  open = new Set; ezS = ezA = 0; pk = {};
  await notes(s); if (cur !== s || location.hash !== '#s-' + s) return;
  drawList();
  $('#back').onclick = () => { location.hash = rvw ? '' : 'b-' + tab; };
  const size = d => { const v = Math.max(24, Math.min(56, parseInt(getComputedStyle(document.documentElement).getPropertyValue('--ar')) + d)); document.documentElement.style.setProperty('--ar', v + 'px'); mem.set('size', v); paint(document); };
  $('.tools').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'asb') { fetch('quran/pages.json').then(r => r.json()).then(j => { PGS = j; location.hash = 'p-' + j.s[cur - 1]; }, () => toast('Не открылось. Проверьте интернет.')); return; }
    if (b.id === 'hear') { if (rev) return reveal(true); for (let a = -1; a <= text[s].length; a++) if (has(s, a)) { rev = { s, a }; return play(s, a); } return; }
    if (b.id === 'less') size(-4); if (b.id === 'more') size(4); if (b.id === 'many') many(s);
    if (b.id === 'hide') { const all = [...document.querySelectorAll('#list .a[data-a]')].map(x => +x.dataset.a); if (open.size) stop(); pk = {}; open = open.size ? new Set : new Set(all); refresh(s); }
  };
  $('#list').onclick = e => {
    const el = e.target.closest('.a[data-a]'); if (!el) return;
    const a = +el.dataset.a;
    const k = tab === 't' || tab === 'p' ? tab : '';
    if (e.target.closest('.set')) return a < 0 && !k ? one(1, 0) : one(s, a, k);
    if (e.target.closest('.wr')) return write(s, a, k);
    if (e.target.closest('.see')) { delete pk[a]; if (open.has(a)) { open.delete(a); stop(); } else open.add(a); return refresh(s); }
    if (e.target.closest('.know')) { const id = `${s}-${a}`; if (EZ.has(id)) EZ.delete(id); else { EZ.add(id); snd(soft); } mem.set('ez', JSON.stringify([...EZ])); learn(s, a, EZ.has(id)); return refresh(s); }
    if (k) { if (e.target.closest('.ls')) play(s, a, true, k); else if (a && has(s, a) && !e.target.closest('.tx,.ed')) play(s, a, true); return; }
    if (tab === 'ez' && !e.target.closest('.ls,.num')) { if (e.target.closest('.ed') || a < 1) return; if (!open.has(a)) return peek(s, a); const go = has(s, a); if (!rvw) { ezA = ezA === a && !go ? 0 : a; refresh(s); } if (go) play(s, a, true); return; }
    if (has(s, a)) play(s, a, true);
  };
  if (jump) { const el = $(`.a[data-a="${jump}"]`); jump = 0; if (el) el.scrollIntoView({ block: 'center' }); } else scrollTo(0, 0);
}
// Папки: таджвид, задания, дуа, вопросы. Записи с названием, текстом и голосом, хранятся как пояснения к суре 0.
const FOLD = {
  j: { ar: 'التَّجْوِيد', w: ['урок', 'урока', 'уроков'], add: 'Добавить урок', it: 'урок', h: 'Название', x: 'Текст урока', no: 'Уроки таджвида скоро появятся, ин ша Аллах.' },
  z: { ar: 'الْوَاجِبَات', w: ['задание', 'задания', 'заданий'], add: 'Добавить задание', it: 'задание', h: 'Что задано', x: 'Подробнее', no: 'Заданий пока нет.', neu: 1, s: 1 },
  d: { ar: 'الْأَدْعِيَة', w: ['дуа', 'дуа', 'дуа'], add: 'Добавить дуа', it: 'дуа', h: 'Когда читают', x: 'Перевод и источник', no: 'Дуа скоро появятся, ин ша Аллах.', r: 1 },
  f: { ar: 'الْفَرَائِض', w: ['тема', 'темы', 'тем'], add: 'Добавить тему', it: 'тему', h: 'Название', x: 'Текст', no: 'Темы скоро появятся, ин ша Аллах.' },
  v: { ar: 'سُؤَالٌ وَجَوَاب', w: ['вопрос', 'вопроса', 'вопросов'], add: 'Добавить вопрос', it: 'вопрос', h: 'Вопрос', x: 'Ответ', no: 'Вопросы и ответы скоро появятся, ин ша Аллах.' },
  m: { ar: 'مَوَادُّ الدَّرْس', w: ['материал', 'материала', 'материалов'], add: 'Добавить материал', it: 'материал', h: 'Название', x: 'Текст', no: 'Материалы скоро появятся, ин ша Аллах.', g: 1 },
  b: { ar: 'الْمَكْتَبَة', w: ['книга', 'книги', 'книг'], add: 'Добавить книгу', it: 'книгу', h: 'Название книги', x: 'Автор и о чём книга', no: 'Книги скоро появятся, ин ша Аллах.', g: 1 }
};
const unf = new Set; let fk = '', DR = null;
const DONE = (() => { try { return new Set(JSON.parse(mem.get('done', '[]'))); } catch { return new Set; } })();
// Черновики видит только учитель. Ученикам текст открывается после того, как учитель его проверил и сохранил.
async function drafts() { if (DR || !(editor() || fk === 'v')) return; try { DR = await (await fetch('quran/drafts.json')).json(); } catch { DR = null; } }
// Готовый тафсир «Аль-Мухтасар» на весь Коран. По условиям QuranEnc.com текст менять нельзя.
const MUH = {}, MSRC = 'Тафсир «Аль-Мухтасар», Центр тафсира<br>Источник: QuranEnc.com';
async function muh(s) { if (MUH[s]) return; try { const r = await fetch(`quran/m${s}.json`); if (r.ok) MUH[s] = await r.json(); } catch {} }
const draft = (k, s, a) => editor() && DR && DR[k] && DR[k][s] && DR[k][s][a] || '';
async function folder(k) {
  fk = k; const F = FOLD[k];
  app.innerHTML = '<p class="wait">Открываю…</p>';
  await Promise.all([notes(0), drafts(), 'jfm'.includes(k) && lessHand(), k === 'd' && dtr()]); if (location.hash !== '#f-' + k) return;
  document.title = `${TABS[k]} · ${S.title}`;
  app.innerHTML = `<div class="sura"><header class="top"><div class="in row"><button class="ic" id="back" aria-label="На главную">${IC.back}</button><div><h1>${TABS[k]}</h1><p class="sum" id="cnt"></p></div><span class="ic"></span></div></header>
    <main>${tabs(k, 2)}${editor() ? `<div class="tools"><button class="btn" id="add">${F.add}</button></div>` : ''}<div class="page">${orn(`<span class="ar big" lang="ar">${F.ar}</span>`)}<div id="list" class="les"></div></div></main></div>`;
  $('#back').onclick = () => { location.hash = ''; };
  if (editor()) $('#add').onclick = () => lesson(0);
  $('#list').onclick = e => {
    const dc = e.target.closest('.dct'); if (dc) { const c = dc.dataset.c; OPEN[k] = OPEN[k] === c ? '' : c; drawFolder(); const b = [...document.querySelectorAll('.dct')].find(x => x.dataset.c === c), y = b.getBoundingClientRect().top; if (y < 90) scrollBy(0, y - 90); return; }
    const lb = e.target.closest('[data-lv]'); if (lb) { mem.set('lv', lb.dataset.lv); return drawFolder(); }
    if (k === 'z') { const le = e.target.closest('.le'); if (le && e.target.closest('.opn')) return goTask(NOTES[0].z[le.dataset.a]); if (le && e.target.closest('.say')) return tell(+le.dataset.a); }
    if (e.target.closest('#kh')) { fetch('quran/pages.json').then(r => r.json()).then(j => { PGS = j; location.hash = 'p-' + (j.n + 1); }, () => toast('Не открылось. Проверьте интернет.')); return; }
    const al = e.target.closest('#alld'); if (al) {
      if (!al.dataset.sure) { al.dataset.sure = 1; al.className = 'btn red'; al.textContent = 'Я проверила всё, открыть'; return; }
      const N = NOTES[0][k]; let id = Math.max(0, ...Object.keys(N).map(Number)); const add = {}; DR[k].forEach(x => { if (!taken(N, x.h)) add[++id] = x; });
      al.disabled = true; al.textContent = 'Сохраняю…'; busy = true;
      BACK.note(0, k, null, add).then(async r => { S.notes = r.notes; S.kinds = r.kinds; busy = false; await notes(0); drawFolder(); toast('Готово'); }, x => { busy = false; toast(x.message); drawFolder(); });
      return;
    }
    const dr = e.target.closest('[data-dr]'); if (dr) return lesson(0, DR[k][dr.dataset.dr]);
    const el = e.target.closest('.le'); if (!el) return; const a = +el.dataset.a, id = k + a;
    if (e.target.closest('.hd2')) { unf.has(id) ? unf.delete(id) : unf.add(id); drawFolder(); }
    else if (e.target.closest('.ls')) play(0, a, true, k);
    else if (e.target.closest('.done')) { DONE.has(a) ? DONE.delete(a) : DONE.add(a); mem.set('done', JSON.stringify([...DONE])); drawFolder(); }
    else if (e.target.closest('[data-f]')) view1(NOTES[0][k][a], e.target.closest('[data-f]').dataset.f);
    else if (e.target.closest('.mv')) moveIt(a, +e.target.closest('.mv').dataset.m);
    else if (e.target.closest('.wr')) lesson(a);
    else if (e.target.closest('.set')) one(0, a, k);
  };
  drawFolder(); scrollTo(0, 0);
  if (k === 'z' && !editor()) mem.set('zs', tasks().join(','));
}
const OPEN = { v: 'Чаще всего спрашивают', d: 'Чтение Корана', j: 'Основы', f: '32 фарза' }; // открытая тема в каждой папке
const REST = { m: 'Общее', d: 'Другие дуа', j: 'Другие уроки', f: 'Другие темы', z: 'Другие задания', v: 'Другие вопросы', b: 'Другие книги' };
const CATS = { d: ['Чтение Корана', 'Дуа из Корана', 'Салават и зикр', 'Утро и вечер', 'Сон', 'Намаз и мечеть', 'Дом и еда', 'В трудную минуту', 'Защита', 'За родителей', 'За детей', 'Семья и близкие', 'За умерших', 'Прощение', 'Рамадан', 'Хадж и умра', 'Дорога и погода'],
    j: ['Основы', 'Махраджи', 'Сифаты', 'Твёрдые и мягкие', 'Нун с сукуном и танвин', 'Мим и гунна', 'Лям', 'Мадды', 'Хамза и соединение слов', 'Остановка', 'Особые места', 'Практика'],
    f: ['32 фарза', 'Иман', 'Ислам', 'Чистота', 'Намаз', 'Пост, закят, хадж'],
    v: ['Чаще всего спрашивают', 'Омовение и чистота', 'Женские вопросы', 'Чтение и ошибки', 'Намаз', 'Аят саджда', 'Заучивание', 'Хатм', 'Дети', 'Душа и дуа', 'Занятия здесь'] };
// Темы папки: готовые и те, что добавил учитель.
const cats = k => k === 'z' ? null : [...new Set([...(CATS[k] || []), ...Object.values(NOTES[0][k]).map(x => x.c).filter(Boolean)])];
const taken = (N, h) => Object.values(N).some(x => x.h === h || x.k0 === h); // черновик уже открыт, даже если его переименовали
const pos = (N, a) => N[a].n || a;
function drawFolder() {
  const k = fk, F = FOLD[k], N = NOTES[0][k], L = Object.keys(N).map(Number).sort((a, b) => F.neu ? b - a : pos(N, a) - pos(N, b)).filter(a => editor() || !N[a].g || N[a].g === S.g), ed = editor();
  const left = k === 'z' && !ed ? L.filter(a => !DONE.has(a)).length : -1;
  const wait = k === 'v' && DR && DR.v ? DR.v.filter(x => !taken(N, x.h)).length : 0;
  $('#cnt').textContent = wait ? `${L.length + wait} ${plural(L.length + wait, ...F.w)}` : !L.length ? (k === 'v' ? 'и ответы' : 'пока пусто') : left >= 0 ? (left ? `осталось сделать: ${left}` : 'всё сделано') : `${L.length} ${plural(L.length, ...F.w)}`;
  const dr = (ed || k === 'v') && DR && Array.isArray(DR[k]) ? DR[k].map((x, i) => [x, i]).filter(([x]) => !taken(N, x.h)) : [];
  const CAT = cats(k);
  const lvs = k === 'j' && L.some(a => N[a].l === 2), lv = lvs ? +mem.get('lv', 0) : 0;
  if (lv) L.splice(0, L.length, ...L.filter(a => (N[a].l || 1) === lv)), $('#cnt').textContent = `${L.length} ${plural(L.length, ...F.w)}`;
  const gr = CAT && L.some(a => N[a].c), dcat = OPEN[k];
  if (gr) { const o = x => { const i = CAT.indexOf(x || ''); return i < 0 ? 99 : i; }; L.sort((a, b) => o(N[a].c) - o(N[b].c) || pos(N, a) - pos(N, b)); }
  const kh = k === 'd' ? '<a class="drb kh" href="#azan"><b>Эзан и икамет</b><span>Открыть</span></a><button class="drb kh" id="kh"><b>Дуа хатма, когда завершили Коран</b><span>Открыть</span></button>' : '';
  let last = '', num = 0;
  const cat = (x, f) => { if (!CAT || (f && !gr) || (x || REST[k]) === last) return ''; last = x || REST[k]; if (f) num = 0; if (!f) return `<h3 class="drh">${esc(last)}</h3>`;
    const o = dcat === last; return `<button class="dct" data-c="${esc(last)}" aria-expanded="${o}"><b>${esc(last)}</b><span>${L.filter(a => (N[a].c || REST[k]) === last).length}</span><i>${o ? '−' : '+'}</i></button>`; };
  if (k === 'b' && L.length) { $('#list').innerHTML = shelfList(N, L, ed, gr); pics($('#list')); return; }
  const lvh = lvs ? `<div class="chips lv">${[[0, 'Все'], [1, 'Начинающим'], [2, 'Продолжающим']].map(([v, n]) => `<button data-lv="${v}" aria-pressed="${lv === v}">${n}</button>`).join('')}</div>` : '';
  $('#list').innerHTML = lvh + kh + (L.map((a, i) => { const ct = cat(N[a].c, 1); num++; if (gr && last !== dcat) return ct; const o = unf.has(k + a), h = has(0, a, k), dn = k === 'z' && !ed && DONE.has(a); return `${ct}<div class="le" data-a="${a}"><button class="hd2" aria-expanded="${o}"><span class="num ${dn ? 'full' : ''}">${dn ? '✓' : F.neu ? L.length - i : gr ? num : i + 1}</span><b>${esc(N[a].h)}</b><span class="ar2">${o ? '−' : '+'}</span></button>
    ${o ? `<div class="bd">${N[a].r ? `<p class="ar dua" lang="ar">${esc(N[a].r)}</p>${trOf(N[a]) ? `<p class="trn">${trHtml(trOf(N[a]))}</p>` : ''}` : ''}${N[a].x ? `${'jfm'.includes(k) ? less(N[a].x) : `<p class="tx">${esc(N[a].x)}</p>`}` : ''}${att(N[a])}${h ? '<button class="btn ls">Слушать</button>' : ''}${k === 'z' && N[a].s ? `<button class="btn ${dn ? 'line' : ''} opn">Открыть: ${span(N[a])}</button>` : ''}${k === 'z' && !ed && dn ? '<button class="btn line say">Сообщить учителю</button>' : ''}${k === 'z' && !ed ? `<button class="btn ${dn || N[a].s ? '' : 'line'} done" aria-pressed="${dn}">${dn ? 'Сделано ✓' : 'Отметить: сделано'}</button>` : ''}${ed ? `<div class="ed two"><button class="btn line wr">Изменить</button><button class="btn line set">${h ? 'Изменить голос' : 'Голос'}</button>${k !== 'z' && L.length > 1 ? '<button class="btn line mv" data-m="-1" aria-label="Поднять выше">↑</button><button class="btn line mv" data-m="1" aria-label="Опустить ниже">↓</button>' : ''}</div>${N[a].g ? `<p class="hint">Видят только ${N[a].g === 'm' ? 'мужчины' : 'женщины'}</p>` : ''}` : ''}</div>` : ''}</div>`; }).join('')
    || (dr.length ? '' : `<p class="soon">${ed ? `Здесь пока пусто. Нажмите «${F.add}».` : F.no}</p>`))
    + (dr.length ? `<h3 class="drh">${k === 'v' ? (ed ? 'Ответы на проверку' : 'Вопросы к оджа') : 'Черновики'}</h3><p class="hint">${k === 'v' ? (ed ? 'Нажмите вопрос, прочитайте ответ, поправьте и сохраните. Ученики увидят его после сохранения. Голос можно добавить потом.' : 'Ответ учительницы появится здесь, текстом или голосом.') : 'Ученики их не видят. Проверьте и сохраните.'}</p>${dr.length > 2 && dr.every(([x]) => x.x) ? `<button class="btn line" id="alld">Открыть все ученикам: ${dr.length}</button>` : ''}${dr.map(([x, i], j) => `${j ? '' : (last = '', '')}${cat(x.c)}${ed ? `<button class="drb" data-dr="${i}"><b>${esc(x.h)}</b><span>${k === 'v' && !x.x ? 'Ответить' : 'Проверить'}</span></button>` : `<div class="drb wq"><b>${esc(x.h)}</b><span>Скоро ответ</span></div>`}`).join('')}` : '');
  if (k === 'j' && L.length) $('#list').insertAdjacentHTML('beforeend', '<p class="src">Уроки сверены с книгой «‘Ильм таджвид. Шарх таджвид Карабаши», Казань, Хузур, 2021. Рисунок органов речи: учительница.</p>');
  if (window.DEMO && !ed && 'jfdv'.includes(k)) $('#list').insertAdjacentHTML('afterbegin', `<p class="hint dm">${k === 'v' ? 'Ответы даны по ханафитскому мазхабу. ' : ''}Пробная версия: учительница эти тексты ещё не проверила.</p>`);
  if (k === 'd' && L.length) $('#list').insertAdjacentHTML('beforeend', '<p class="src"><u>Подчёркнутую</u> гласную тяните. h это лёгкий выдох, ‘ это айн, къ и гъ твёрдые.<br>Транскрипция только помогает: точные звуки слушайте у учителя.</p>');
  if (k === 'v' && !ed && teach().tel) $('#list').insertAdjacentHTML('afterbegin', `<div class="askt"><p>Не нашли свой вопрос? Спросите учителя.</p><button class="btn line wab">Написать учителю</button></div>`), $('.askt .wab').onclick = () => tell(0, 'q');
  if ('jfm'.includes(k)) paint($('#list'));
  pics($('#list'));
}
// Библиотека: обложка, название и кнопка «Читать».
const shelfList = (N, L, ed, gr) => { let t0 = null; return L.map(a => { const o = N[a], Q = o.q || [], im = Q.find(q => q.t === 'i'), P = Q.filter(q => q.t === 'p'), t = o.c || REST.b, hd = gr && t !== t0 ? `<h3 class="drh">${esc(t)}</h3>` : ''; t0 = t;
  return `${hd}<div class="le lib" data-a="${a}"><div class="cov c-${'e r d j'.split(' ')[a % 4]}">${im ? `<button type="button" class="ph" data-f="${(P[0] || im).i}" data-cv="${im.i}" aria-label="Открыть книгу"></button>` : `<b>${esc(o.h)}</b>${ROSE}`}</div><div class="lt"><h4>${esc(o.h)}</h4>${o.x ? `<p class="tx">${esc(o.x)}</p>` : ''}${P.map((q, i) => `<button class="btn ${i ? 'line' : ''}" data-f="${q.i}">${P.length > 1 ? esc(q.n) : 'Читать'}</button>`).join('')}${o.u ? `<a class="btn line" href="${esc(o.u)}" target="_blank" rel="noopener">Открыть ссылку</a>` : ''}${P[0] ? `<small>${q1(P)}</small>` : ''}${ed ? '<button class="btn line wr">Изменить</button>' : ''}</div></div>`; }).join(''); };
const q1 = P => { const n = P.reduce((x, q) => x + (q.p || 0), 0); return `${n} ${plural(n, 'страница', 'страницы', 'страниц')}`; };
// Урок таджвида: подзаголовки, пункты, примеры почерком Мусхафа и вопросы с ответом.
let TJ = null; const TK = [];
// Транскрипция дуа. Готовая находится по арабскому тексту, учитель может вписать свою. Долгая гласная подчёркнута.
let DTR = null;
async function dtr() { if (!DTR) try { DTR = await (await fetch('quran/dtr.json')).json(); } catch { DTR = null; } }
const trOf = o => 'tr' in o ? o.tr : DTR && DTR[o.r] || '';
const trHtml = t => esc(t).replace(/(.)\u0304/gu, '<u>$1</u>').split('\n').map(x => `<span>${x}</span>`).join('');
async function lessHand() { if (TJ) return; try { const [t] = await Promise.all([fetch('quran/tj.json').then(r => r.json()), loadHand(1)]); TJ = t; HAND[900] = []; text[900] = []; Object.keys(t).forEach((k, i) => { TK[k] = i + 1; HAND[900][i] = t[k]; text[900][i] = k.slice(k.indexOf(' ') + 1); }); } catch { TJ = null; } }
const PIC = {"m0": [1000, 1289], "m1": [1000, 947], "m2": [1000, 947], "m3": [1000, 868], "m4": [1000, 868], "m5": [1000, 1316], "m6": [1000, 1250], "m7": [1000, 842], "m8": [1000, 1066]}; // рисунки махраджей в папке img
const mix = t => esc(LNG.t(t)).replace(/[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff]+(?:[ ]+[\u0600-\u06ff]+)*/g, w => `<span class="la" lang="ar" dir="rtl">${w}</span>`);
function less(x) {
  // Таблица правила: =# заголовок, =h названия, =t пояснения, =f формула, =e примеры «текст@сура:аят», столбцы через |
  let o = '', ul = 0, tb = 0; const end = () => { if (ul) { o += '</ul>'; ul = 0; } if (tb) { o += '</div></div>'; tb = 0; } };
  const cell = (k, t) => { if (!t) return ''; const m = k === 'e' && /^(.+)@(\d+:\d+)$/.exec(t); if (m) { const h = TJ && TK[`${m[2]} ${m[1]}`]; return `<div class="ar" lang="ar">${h ? ayah(900, h) : lafz(m[1])}</div><small>${m[2]}</small>`; }
    if (k === 'f') return `<div class="ar" lang="ar" dir="rtl">${t.split(/ ([+=]) /).map(w => /^[+=]$/.test(w) ? ` <b>${w}</b> ` : /[а-яё]/i.test(w) ? `<em dir="ltr">${esc(w)}</em>` : `<span>${esc(w)}</span>`).join('')}</div>`; return mix(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); };
  // Если примеров в столбцах поровну, идут строками. Если нет, каждый столбец делит высоту сам, без пустых клеток.
  const LN = x.split('\n').map(y => y.trim()).filter(Boolean), cut = y => y.slice(3).split('|').map(z => z.trim());
  for (let q = 0; q < LN.length; q++) {
    const t = LN[q];
    if (/^=[fe] /.test(t) && tb) { let z = q; while (LN[z + 1] && LN[z + 1].slice(0, 3) === t.slice(0, 3)) z++; const G = LN.slice(q, z + 1).map(cut); if (z > q && G.some(y => y.some(c => !c))) { o += `<div class="rtr k${t[1]} kx">${G[0].map((_, i) => `<div>${G.filter(y => y[i]).map(y => `<div>${cell(t[1], y[i])}</div>`).join('')}</div>`).join('')}</div>`; q = z; continue; } }
    const p = t.split('|').map(y => y.trim());
    if (/^=[#htfe] /.test(t)) { const k = t[1], C = t.slice(3).split('|').map(y => y.trim()); if (ul) { o += '</ul>'; ul = 0; } if (!tb) { o += '<div class="rt1">'; tb = 1; }
      if (k === '#') o += `<h4>${mix(C[0])}</h4><div class="rtb">`; else o += `<div class="rtr k${k}${k === 'h' && C.length > 2 && C.some(c => c.length > 11) ? ' lng' : ''}">${C.map(c => `<div>${cell(k, c)}</div>`).join('')}</div>`; continue; }
    if (t[0] === '-') { if (!ul) { o += '<ul>'; ul = 1; } o += `<li>${mix(t.slice(1).trim())}</li>`; continue; }
    end();
    if (t[0] === '&' && PIC[p[0].slice(1).trim()]) { const n = p[0].slice(1).trim(), [w, h] = PIC[n]; o += `<figure><img src="img/${n}.webp" width="${w}" height="${h}" loading="lazy" alt="${esc(p[1] || '')}"><figcaption>${mix(p[1] || '')}</figcaption></figure>`; }
    else if (t[0] === '!') o += `<p class="ar big1" lang="ar">${esc(t.slice(1).trim())}</p>`;
    else if (t[0] === '#') o += `<h4>${mix(t.slice(1).trim())}</h4>`;
    else if (t[0] === '?' && p.length > 1) o += `<details><summary>${mix(p[0].slice(1).trim())}</summary><p>${mix(p.slice(1).join(' '))}</p></details>`;
    else if (p.length > 2 && /^\d+:\d+$/.test(p[1])) { const h = TJ && TK[`${p[1]} ${p[0]}`]; o += `<div class="ex"><div class="ar" lang="ar">${h ? ayah(900, h) : lafz(p[0])}</div><p>${mix(p.slice(2).join(' '))} <small>сура ${p[1].replace(':', ', аят ')}</small></p></div>`; }
    else o += `<p>${mix(t)}</p>`;
  }
  end(); return `<div class="less">${o}</div>`;
}
// Порядок записей внутри темы меняется стрелками.
async function moveIt(a, d) {
  const k = fk, N = NOTES[0][k], G = Object.keys(N).map(Number).filter(x => (N[x].c || '') === (N[a].c || '')).sort((x, y) => pos(N, x) - pos(N, y)), i = G.indexOf(a), j = i + d;
  if (busy || j < 0 || j >= G.length) return toast(busy ? 'Подождите, сохраняю.' : d < 0 ? 'Уже первый' : 'Уже последний');
  [G[i], G[j]] = [G[j], G[i]]; const up = {}; G.forEach((x, n) => { up[x] = { ...N[x], n: n + 1 }; });
  busy = true; toast('Сохраняю…');
  try { const r = await BACK.note(0, k, null, up); S.notes = r.notes; S.kinds = r.kinds; await notes(0); drawFolder(); toast('Порядок сохранён'); } catch (x) { toast(x.message); } finally { busy = false; }
}
// Фото уменьшаем до размера экрана, чтобы открывалось быстро.
async function photo(file) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const z = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * z); c.height = Math.round(im.naturalHeight * z);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .84)); if (!b) throw 0;
    return { t: 'i', w: c.width, h: c.height, n: file.name.slice(0, 80), blob: b };
  } catch { throw Error('Это фото не открылось. Выберите JPG или PNG.'); } finally { URL.revokeObjectURL(u); }
}
let PJ = null;
const pdfjs = () => PJ = PJ || import('./pdf/pdf.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('pdf/worker.js', document.baseURI).href; return m; }).catch(() => { PJ = null; throw Error('Просмотр PDF не загрузился. Проверьте интернет.'); });
async function pdfIn(file) {
  if (file.size > 20e6) throw Error('PDF слишком большой. Можно до 20 МБ.');
  const m = await pdfjs(); let d;
  try { d = await m.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; } catch { throw Error('Этот PDF не открылся. Проверьте, что он без пароля.'); }
  const p = d.numPages; let cv = null;
  if (fk === 'b') try { const pg = await d.getPage(1), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 700 / v1.width }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .84)); if (b) cv = { t: 'i', w: c.width, h: c.height, n: 'Обложка', blob: b }; } catch {}
  d.loadingTask.destroy(); return { t: 'p', p, n: file.name.replace(/\.pdf$/i, '').slice(0, 80), blob: file, cv };
}
const FU = {}; // открытые файлы
const fileOf = i => FU[i] = FU[i] || BACK.file(i).catch(e => { delete FU[i]; throw e; });
const picUrl = async i => { const k = 'u' + i; return FU[k] = FU[k] || URL.createObjectURL(new Blob([await fileOf(i)], { type: 'image/jpeg' })); };
const site1 = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const att = o => `${(o.q || []).map(q => q.t === 'i' ? `<button type="button" class="ph" data-f="${q.i}" style="aspect-ratio:${q.w}/${q.h}" aria-label="Открыть фото"></button>` : `<button type="button" class="pdfb" data-f="${q.i}"><i>PDF</i><span><b>${esc(q.n)}</b><small>${q.p} ${plural(q.p, 'страница', 'страницы', 'страниц')}</small></span></button>`).join('')}${/^https?:\/\//.test(o.u || '') ? `<a class="btn line" href="${esc(o.u)}" target="_blank" rel="noopener noreferrer">${/youtu|rutube|vk(video)?\.|t\.me|instagram/.test(site1(o.u)) ? 'Смотреть видео' : 'Открыть ссылку'}</a>` : ''}`;
function pics(root) { root.querySelectorAll('.ph').forEach(async b => { try { const u = await picUrl(b.dataset.cv || b.dataset.f); if (b.isConnected) b.innerHTML = `<img src="${u}" alt="">`; } catch (x) { if (b.isConnected) b.textContent = x.message; } }); }
// Просмотр фото и PDF на весь экран.
let shut = null;
async function view1(o, id) {
  const q = (o.q || []).find(x => x.i === id); if (!q) return; if (shut) shut();
  const v = document.createElement('div'); v.id = 'vw'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
  v.innerHTML = `<div class="vh"><button class="ic" id="vx" aria-label="Закрыть">${IC.close}</button><b>${esc(q.t === 'p' ? q.n : o.h)}</b><button class="ic" id="vm" aria-label="Мельче">−</button><button class="ic" id="vp" aria-label="Крупнее">+</button></div><div class="vb"><p class="wait">Открываю…</p></div>`;
  document.body.append(v); const box = v.querySelector('.vb'), old = document.body.style.overflow; document.body.style.overflow = 'hidden';
  let z = 1, doc = null, eye2 = null; const list = [];
  const key = e => { if (e.key === 'Escape') shut(); }; addEventListener('keydown', key);
  shut = () => { shut = null; removeEventListener('keydown', key); if (eye2) eye2.disconnect(); if (doc) doc.loadingTask.destroy(); v.remove(); document.body.style.overflow = old; };
  v.querySelector('#vx').onclick = () => shut();
  const size = () => { list.forEach(c => { c.style.width = z * 100 + '%'; }); if (eye2) list.forEach(c => { c.done = 0; eye2.unobserve(c); eye2.observe(c); }); };
  v.querySelector('#vp').onclick = () => { z = Math.min(3, z + .5); size(); }; v.querySelector('#vm').onclick = () => { z = Math.max(1, z - .5); size(); };
  try {
    if (q.t === 'i') { const u = await picUrl(id); if (!v.isConnected) return; box.innerHTML = `<img src="${u}" alt="">`; list.push(box.firstChild); return; }
    const [m, buf] = await Promise.all([pdfjs(), fileOf(id)]); if (!v.isConnected) return;
    doc = await m.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false }).promise; if (!v.isConnected) return doc.loadingTask.destroy();
    const f = (await doc.getPage(1)).getViewport({ scale: 1 }); box.innerHTML = '';
    // Рисуются только страницы рядом с экраном.
    eye2 = new IntersectionObserver(es => es.forEach(async e => {
      const c = e.target; if (!e.isIntersecting) { if (c.done) { c.done = 0; c.width = c.height = 0; } return; }
      if (c.done || c.job) return; c.job = 1;
      try { const pg = await doc.getPage(c.no), w = pg.getViewport({ scale: 1 }), s = Math.min(c.clientWidth * Math.min(devicePixelRatio || 1, 2), 2400) / w.width, vp = pg.getViewport({ scale: s }); c.style.aspectRatio = `${w.width}/${w.height}`; c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; c.done = 1; } catch {} c.job = 0;
    }), { root: box, rootMargin: '700px 0px' });
    for (let i = 1; i <= doc.numPages; i++) { const c = document.createElement('canvas'); c.no = i; c.width = c.height = 0; c.style.aspectRatio = `${f.width}/${f.height}`; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Страница ' + i); box.append(c); list.push(c); }
    size();
  } catch (x) { if (v.isConnected) box.innerHTML = `<p class="wait">${esc(x.message || 'Не открылось. Попробуйте ещё раз.')}</p>`; }
}
addEventListener('hashchange', () => { if (shut) shut(); });
// Кнопки, которые ставят разметку в текст урока, чтобы её не нужно было помнить.
const MARK = { h: ['Заголовок', '# ', 'Заголовок'], p: ['Пункт', '- ', 'текст пункта'], a: ['Арабский', '! ', 'بِسْمِ اللَّهِ'], e: ['Пример', '', 'ٱلرَّحۡمَٰنِ | 1:1 | пояснение'], q: ['Вопрос', '? ', 'вопрос | ответ'] };
function lesson(a, d) {
  const k = fk, F = FOLD[k], N = NOTES[0][k], o = N[a] || d || { h: '', x: '' }, rich = 'jfm'.includes(k), C = cats(k);
  const Q = (o.q || []).map(x => ({ ...x })), gone = [];
  openSheet(`${headHtml(a ? 'Изменить ' + F.it : d ? (k === 'v' ? 'Ответ на вопрос' : 'Черновик: проверьте') : F.add)}<form><label for="nh">${F.h}</label><input id="nh" name="nh" maxlength="160" autocomplete="off" value="${esc(o.h)}" required>${C ? `<label for="nc">Тема</label><select id="nc" name="nc"><option value="">${REST[k]}</option>${C.map(x => `<option ${x === o.c ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="+">Своя тема…</option></select><input id="nc2" name="nc2" maxlength="60" autocomplete="off" placeholder="Название темы" aria-label="Название своей темы" hidden>` : ''}${F.r ? `<label for="nr">По-арабски</label><textarea id="nr" name="nr" class="ar" lang="ar" rows="4" maxlength="3000">${esc(o.r || '')}</textarea><label for="ntr">Транскрипция<small>Русскими буквами</small></label><textarea id="ntr" name="ntr" rows="4" maxlength="4000">${esc(o.r ? trOf(o) : '')}</textarea>` : ''}<label for="nt">${F.x}</label>${rich ? `<div class="mk">${Object.entries(MARK).map(([x, m]) => `<button type="button" data-k="${x}">${m[0]}</button>`).join('')}<button type="button" id="see" aria-pressed="false">Посмотреть</button></div>` : ''}<textarea id="nt" name="nt" rows="${rich ? 10 : 7}" maxlength="20000">${esc(o.x)}</textarea><div id="pre" hidden></div>
    <label>Фото и PDF</label><div id="qs"></div><div class="two2"><button type="button" class="btn line" id="af">Добавить фото</button><button type="button" class="btn line" id="ap">Добавить PDF</button></div><input type="file" id="ff" accept="image/*" multiple hidden><input type="file" id="fp" accept="application/pdf,.pdf" hidden>
    <label for="nu">Ссылка на видео или сайт</label><input id="nu" name="nu" inputmode="url" maxlength="500" autocomplete="off" autocapitalize="none" placeholder="https://" value="${esc(o.u || '')}">${F.g ? `<label for="ng">Кто видит</label><select id="ng" name="ng"><option value="">Все</option><option value="w" ${o.g === 'w' ? 'selected' : ''}>Женщины</option><option value="m" ${o.g === 'm' ? 'selected' : ''}>Мужчины</option></select>` : ''}${F.s ? `<label for="zs">Открыть суру<small>Необязательно. У ученика появится кнопка «Начать».</small></label><select id="zs" name="zs"><option value="">Без суры</option>${IDX.map((x, i) => `<option value="${i + 1}" ${o.s === i + 1 ? 'selected' : ''}>${i + 1}. ${x[0]}</option>`).join('')}</select><div class="two2"><div><label for="z1">С аята</label><input id="z1" name="z1" inputmode="numeric" maxlength="3" value="${o.a1 || ''}"></div><div><label for="z2">По аят</label><input id="z2" name="z2" inputmode="numeric" maxlength="3" value="${o.a2 || ''}"></div></div>` : ''}${k === 'j' ? `<label for="zl">Кому</label><select id="zl" name="zl"><option value="1">Начинающим</option><option value="2" ${o.l === 2 ? 'selected' : ''}>Продолжающим</option></select>` : ''}<p class="err" role="alert"></p><div class="stack"><button class="btn" id="sv">Сохранить</button>${a ? '<button type="button" class="btn lineRed" id="del">Удалить</button>' : ''}</div></form>`);
  const err = t => { const e = $('#sheet .err'); if (e) { e.textContent = t; if (t) e.scrollIntoView({ block: 'center' }); } };
  // фото и PDF
  const qs = () => { const el = $('#qs'); if (!el) return; el.innerHTML = Q.map((q, i) => `<div class="qi">${q.t === 'i' ? `<span class="qp" data-i="${i}"></span>` : '<i>PDF</i>'}<b>${q.t === 'i' ? 'Фото' : esc(q.n)}</b><button type="button" class="ic" data-x="${i}" aria-label="Убрать">${IC.close}</button></div>`).join(''); Q.forEach(async (q, i) => { if (q.t !== 'i') return; try { const u = q.url = q.url || (q.blob ? URL.createObjectURL(q.blob) : await picUrl(q.i)), s = $(`.qp[data-i="${i}"]`); if (s && Q[i] === q) s.innerHTML = `<img src="${u}" alt="">`; } catch {} }); };
  qs(); $('#qs').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const q = Q.splice(+b.dataset.x, 1)[0]; if (q.i) gone.push(q.i); qs(); };
  $('#af').onclick = () => $('#ff').click(); $('#ap').onclick = () => $('#fp').click();
  const take = (fn, one) => async e => { const L = [...e.target.files]; e.target.value = ''; err(''); const b = $(one), t = b.textContent; b.disabled = true; b.textContent = 'Готовлю…'; try { for (const f of L) { if (Q.length >= 20) throw Error('Можно до 20 файлов в одной записи.'); const y = await fn(f); if (y.cv && !Q.some(q => q.t === 'i')) Q.unshift(y.cv); delete y.cv; Q.push(y); qs(); } } catch (x) { err(x.message); } b.disabled = false; b.textContent = t; };
  $('#ff').onchange = take(photo, '#af'); $('#fp').onchange = take(pdfIn, '#ap');
  if (C) $('#nc').onchange = e => { $('#nc2').hidden = e.target.value !== '+'; if (e.target.value === '+') $('#nc2').focus(); };
  if (rich) $('.mk').onclick = async e => {
    const b = e.target.closest('button'), t = $('#nt'); if (!b) return;
    if (b.id === 'see') { const on = t.hidden; t.hidden = !on; $('#pre').hidden = on; b.setAttribute('aria-pressed', !on); b.textContent = on ? 'Посмотреть' : 'Править'; $('.mk').classList.toggle('on', !on); if (!on) { await lessHand(); $('#pre').innerHTML = less(t.value); paint($('#pre')); } return; }
    const [, m, x] = MARK[b.dataset.k], T = t.value, sel = T.slice(t.selectionStart, t.selectionEnd), own = sel.trim() && !Object.values(MARK).some(y => y[2] === sel);
    // Выделенный текст превращаем в пункт или заголовок, иначе ставим новую строку после текущей.
    let p = t.selectionStart, e2 = t.selectionEnd; if (!own) { p = T.indexOf('\n', e2); if (p < 0) p = T.length; e2 = p; }
    const nl = p && T[p - 1] !== '\n' ? '\n' : '', w = own ? sel : x;
    t.focus(); t.setRangeText(nl + m + w, p, e2, 'end'); const q = p + nl.length + m.length; t.setSelectionRange(q, q + w.length);
  };
  const go = async (id, v, fl) => { busy = true; try { const r = await BACK.note(0, k, id, v, fl); S.notes = r.notes; S.kinds = r.kinds; } finally { busy = false; } await notes(0); };
  submit($('#sheet form'), async f => {
    const h = f.nh.value.trim(), sv = $('#sv'); if (!h) throw Error('Заполните первую строку.');
    if (k === 'v' && d && !a && !f.nt.value.trim()) throw Error('Напишите ответ. Если ответите голосом, напишите «Слушайте ответ», сохраните и добавьте голос.');
    const id = a || Math.max(0, ...Object.keys(N).map(Number)) + 1, v = { h, x: f.nt.value.trim() };
    if (F.r) { v.r = f.nr.value.trim(); const t = f.ntr.value.trim(); if (t !== (DTR && DTR[v.r] || '')) v.tr = t; }
    if (C) { const c = f.nc.value === '+' ? f.nc2.value.trim() : f.nc.value; if (f.nc.value === '+' && !c) throw Error('Напишите название темы.'); if (c) v.c = c; }
    if (o.n && (v.c || '') === (o.c || '')) v.n = o.n;
    const k0 = o.k0 || (DR && (DR[k] || []).some(x => x.h === o.h) ? o.h : ''); if (k0) v.k0 = k0;
    let u = f.nu.value.trim(); if (u) { if (!/^https?:\/\//i.test(u)) u = 'https://' + u; if (!site1(u).includes('.')) throw Error('Проверьте ссылку: она должна начинаться с https://'); v.u = u; }
    if (F.g && f.ng.value) v.g = f.ng.value;
    if (k === 'j') v.l = +f.zl.value;
    if (F.s && f.zs.value) {
      v.s = +f.zs.value; const mx = IDX[v.s - 1][2], g = x => x.trim() ? +x : 0, a1 = g(f.z1.value), a2 = g(f.z2.value);
      if (!(a1 >= 0 && a1 <= mx && a2 >= 0 && a2 <= mx) || a2 && a2 < a1) throw Error(`В этой суре аяты от 1 до ${mx}. Проверьте номера.`);
      if (a1) v.a1 = a1; if (a1 && a2) v.a2 = a2;
    }
    const add = [], neu = Q.filter(q => !q.i); busy = true;
    try {
      for (const [n, q] of neu.entries()) { sv.textContent = `Загружаю ${n + 1} из ${neu.length}…`; if (!q.up) q.up = await BACK.fileUp(q.blob); add.push(q.up); }
      sv.textContent = 'Сохраняю…';
      if (Q.length) v.q = Q.map(q => ({ i: q.i || q.up.i, t: q.t, n: q.n, ...(q.t === 'i' ? { w: q.w, h: q.h } : { p: q.p }) }));
      await go(id, v, add.length || gone.length ? { add, del: gone } : null);
    } finally { busy = false; if (sv.isConnected) sv.textContent = 'Сохранить'; }
    neu.forEach(q => { FU[q.up.i] = q.blob.arrayBuffer(); });
    OPEN[k] = v.c || REST[k]; unf.add(k + id); closeSheet(); drawFolder(); toast('Сохранено');
  });
  const b = $('#del'); if (b) b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно удалить? Нажмите ещё раз'; b.className = 'btn red'; return; }
    b.disabled = true;
    try { if (P.k === k && P.a === a) stop(); if (has(0, a, k)) { await api('delete', {}, `&k=0-${a}${k}`); delete S.audio[`0-${a}${k}`]; } const del = (o.q || []).map(q => q.i); await go(a, '', del.length ? { add: [], del } : null); closeSheet(); drawFolder(); toast('Удалено'); }
    catch (x) { b.disabled = false; err(x.message); }
  };
}
// Один и тот же ряд вкладок на всех страницах.
let from = 0; // сура, из которой ушли в папку
// У суры четыре вкладки в одну строку, в остальных разделах только голос: туда ведёт полка на главной.
const tabs = (on, w) => `${w === 2 ? '' : `<div class="tabs t4" role="tablist">${['read', 'ez', 't', 'p'].map(k => `<button role="tab" data-t="${k}" aria-selected="${k === on}">${TABS[k]}</button>`).join('')}</div>`}${editor() ? `<div class="voc" role="group" aria-label="Чей голос"><span>Голос</span>${[['w', 'Женский'], ['m', 'Мужской']].map(([v, n]) => `<button data-vo="${v}" aria-pressed="${S.voice === v}">${n}</button>`).join('')}</div>` : ''}`;
/* ---------- книжная полка ---------- */
const BOOKS = ['e', 'read', 'ez', 't', 'p', 'j', 'r', 'z', 'd', 'f', 'v', 'm', 'b'];
const ROSE = `<svg viewBox="0 0 30 30" aria-hidden="true">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<ellipse cx="23.5" cy="15" rx="6" ry="4.7" transform="rotate(${a} 15 15)" fill="#f0d79c"/>`).join('')}<circle cx="15" cy="15" r="5.6" fill="var(--c)"/><circle cx="15" cy="15" r="2.6" fill="#f0d79c"/></svg>`;
// Книга «Задания» стоит на полке, только когда учитель дал задание, и светится, пока новое не открыли.
const tasks = () => Object.keys(NOTES[0] && NOTES[0].z || {}).filter(a => { const o = NOTES[0].z[a]; return o && (!o.g || o.g === S.g); });
const seenZ = () => mem.get('zs', '').split(',');
function zBook() {
  const b = $('.shelf [data-bk=z]'); if (!b || editor()) return;
  const L = tasks(), fresh = L.filter(a => !seenZ().includes(a) && !DONE.has(+a)).length;
  b.hidden = !L.length; b.classList.toggle('glow', fresh > 0); b.setAttribute('aria-label', fresh ? 'Задания, есть новое' : 'Задания');
}
const shown = k => k === 'z' ? editor() || ((S.kinds || {})[0] || '').includes('z') : !'mb'.includes(k) || editor() || ((S.kinds || {})[0] || '').includes(k);
const shelf = () => `<div class="shelf">${BOOKS.filter(shown).map(k => `<button data-bk="${k}" class="c-${k}"><span>${({ e: 'Элифбе', r: 'Таблицы' })[k] || TABS[k]}</span>${ROSE}</button>`).join('')}</div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-bk]'), k = b && b.dataset.bk; if (k) { from = 0; location.hash = k === 'e' || k === 'r' ? k : (FOLD[k] ? 'f-' : 'b-') + k; } });
async function goTab(k) {
  stop();
  if (FOLD[k]) { if (cur) from = cur; else if (!$('.les')) from = 0; location.hash = 'f-' + k; return; }
  tab = k;
  if ($('.les')) { location.hash = from ? 's-' + from : ''; return; }
  if (!cur) { if (k === 't' || k === 'p') await drafts(); location.hash = 'b-' + k; return; }
  const s = cur; await notes(s); if (cur === s) drawList();
}
document.addEventListener('click', async e => { const v = e.target.closest('[data-vo]'); if (v && v.dataset.vo !== S.voice) { stop(); S = await BACK.voice(v.dataset.vo); const y = scrollY; route(); setTimeout(() => scrollTo(0, y), 60); toast(S.voice === 'm' ? 'Теперь вы ставите мужской голос' : 'Теперь вы ставите женский голос'); return; } const b = e.target.closest('.tabs [data-t]'); if (b && b.getAttribute('aria-selected') !== 'true') goTab(b.dataset.t); });
const EMPTY = { t: {}, p: {}, j: {}, z: {}, d: {}, f: {}, v: {}, m: {}, o: {}, r: {}, b: {} };
async function notes(s) {
  if (s && tab !== 't' && tab !== 'p') return;
  if (s) await Promise.all([drafts(), tab === 't' ? muh(s) : trans(s)]);
  const v = (S.notes || {})[s] || 0;
  if (NOTES[s] && NOTES[s].ver === v) return;
  try { NOTES[s] = { ...EMPTY, ver: v, ...await BACK.notes(s) }; } catch (e) { if (!NOTES[s]) NOTES[s] = { ...EMPTY, ver: -1 }; toast(e.message); }
  // Первый список 32 фарзов заменён текстом из книги учителей «Элифбе». Если учитель написал свой, остаётся его.
  if (!s) for (const k in NOTES[0].f || {}) { const o = NOTES[0].f[k]; if (o && o.h === 'Все 32 фарза на одной странице' && /^Фарз это то, что Аллах сделал/.test(o.x)) o.x = F32; }
}
const F32 = "# Столпы веры: 6\n1. Вера в Аллаха;\n2. Вера в Его ангелов;\n3. Вера в Его Книги;\n4. Вера в Его посланников;\n5. Вера в Судный День;\n6. Вера в Предопределение, в то, что предопределение добра и зла от Аллаха.\n# Столпы Ислама: 5\n1. Шахада: Свидетельство веры;\n2. Намаз: Выполнение пятикратного намаза;\n3. Пост: Ежегодное соблюдение поста в месяц Рамазан;\n4. Зекят: Выплата состоятельным мусульманином части имущества в пользу нуждающихся;\n5. Хадж: Для тех, у кого есть возможность, – хотя бы раз в жизни.\n# Фарзы малого омовения (абдест): 4\n1. Омыть лицо 1 раз;\n2. Омыть руки, включая локти, 1 раз;\n3. Протереть мокрыми руками 1/4 часть головы;\n4. Омыть ноги, включая щиколотки, 1 раз.\n# Фарзы полного омовения (гусуль): 3\n1. Прополоскать рот;\n2. Прополоскать нос;\n3. Омыть всё тело, не оставляя сухого места.\n# Фарзы тееммума (омовения чистой землёй): 2\n1. Совершить намерение;\n2. Коснуться ладонями чистой земли и протереть лицо, повторно коснуться земли и протереть руки, включая локти.\n# 12 фарзов намаза\n6 – шарты (внешние условия), 6 – рукны (составляющие) намаза.\n# Шарты намаза: 6\n1. Очищение от хадеса, путём совершения омовения (абдест, гусуль, тееммум);\n2. Очищение от неджеса – удаление нечистот с тела, одежды и места моления;\n3. Прикрытие постыдных мест (аврета);\n4. Направление на киблу. Совершение намаза, обратившись в сторону Каабы;\n5. Время: Совершение намаза вовремя;\n6. Намерение: знать какой намаз совершается и желать его совершить.\n# Рукны намаза: 6\n1. Текбир ифтитах: Произнести текбир в начале намаза;\n2. Кыям: Стоять некоторое время во время намаза;\n3. Кыраат: Прочитать аяты Корана во время кыяма;\n4. Руку: Поясной поклон;\n5. Седжде: Земной поклон. Коснуться земли одновременно коленями, руками, лбом, носом, пальцами ног;\n6. Каде ахира: Сидеть в конце намаза время, равное времени прочтения дуа «Эттахиййату».\nИз книги «Учусь читать Коран. Элифбе», 9-е издание";
const SIZE = '<div class="size"><button id="less" aria-label="Мельче текст">А−</button><button id="more" aria-label="Крупнее текст">А+</button></div>';
function drawList() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
  tab === 'read' ? drawRead() : tab === 'ez' ? drawEz() : drawNotes(tab);
  drawNav();
}
// Тафсир: пояснения к аятам, текстом и голосом. Строка 0 это слово обо всей суре.
function drawNotes(k) {
  const s = cur, ed = editor(), N = (NOTES[s] || {})[k] || {}, L = [...(k === 't' ? [0] : []), ...text[s].map((_, i) => i + 1)], M = k === 't' ? MUH[s] || [] : (TRS[s] || []).map(x => x[0]), FN = k === 'p' && TRS[s] || [], got = L.filter(a => N[a] || M[a - 1] || has(s, a, k));
  $('#cnt').textContent = k === 't' ? 'Тафсир' : 'Перевод смыслов';
  $('.tools').innerHTML = `<p class="hint">${ed ? 'Текстом или голосом' : got.length ? (k === 't' ? 'Пояснения к аятам' : 'Нажмите на аят') : ''}</p>${SIZE}`;
  $('#list').innerHTML = (ed ? L : got).map(a => `<div class="a nt ${P.s === s && P.a === a && (P.k === k || k === 'p' && !P.k) ? 'on' : ''}" data-a="${a}">${a ? `<span class="num">${a}</span><div class="t ar" lang="ar">${ayah(s, a)}</div>` : '<h3>О суре</h3>'}
    ${N[a] ? `${k === 't' ? '<p class="who">Кратко по Ибн Касиру</p>' : '<p class="who">От учителя</p>'}<p class="tx">${esc(N[a])}</p>` : ''}${M[a - 1] ? `${k === 't' ? '<p class="who">Аль-Мухтасар</p>' : N[a] ? '<p class="who">Перевод</p>' : ''}<p class="tx">${esc(M[a - 1])}</p>${FN[a - 1] && FN[a - 1][1] ? `<p class="fnt">${esc(FN[a - 1][1])}</p>` : ''}` : ''}${has(s, a, k) ? '<button class="btn ls">Слушать пояснение</button>' : ''}
    ${ed ? `<div class="ed two"><button class="btn ${!N[a] && draft(k, s, a) ? '' : 'line'} wr">${N[a] ? 'Изменить текст' : draft(k, s, a) ? 'Проверить черновик' : 'Написать'}</button><button class="btn line set">${has(s, a, k) ? 'Изменить голос' : 'Голос'}</button></div>` : ''}</div>`).join('')
    || `<p class="soon">${k === 't' ? 'Тафсир' : 'Перевод'} этой суры скоро появится, ин ша Аллах.</p>`;
  if (M.length) $('#list').insertAdjacentHTML('beforeend', `<p class="src">${k === 't' ? MSRC : TSRC}</p>`);
  if (k === 't' && S.src && (ed || got.length)) $('#list').insertAdjacentHTML('beforeend', `<p class="src">${esc(S.src)}</p>`);
  paint($('#list'));
}
/* ---------- повторение выученного ---------- */
// Выученное возвращается: завтра, через 3 дня, неделю и месяц. Короткая сура повторяется целиком, длинная по 10 аятов.
const STEP = [1, 3, 7, 30], today0 = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
let RP = (() => { try { return JSON.parse(mem.get('rp', '{}')) || {}; } catch { return {}; } })(), rvw = null;
const rpSave = () => mem.set('rp', JSON.stringify(RP));
const unitOf = (s, a) => IDX[s - 1][2] <= 15 ? `${s}` : `${s}:${(a - 1) / 10 | 0}`;
const unitAy = u => [...EZ].filter(k => { const [s, a] = k.split('-').map(Number); return unitOf(s, a) === u; }).map(k => +k.split('-')[1]).sort((x, y) => x - y);
function learn(s, a, on) { // новый аят: повторить завтра
  const u = unitOf(s, a); if (on) RP[u] = { n: 0, d: today0() + 1 }; else if (!unitAy(u).length) delete RP[u]; rpSave();
}
function units() { // то, что выучили до появления повторения, приходит сегодня
  const all = new Set([...EZ].map(k => unitOf(...k.split('-').map(Number)))); let ch = false;
  for (const u of all) if (!RP[u]) { RP[u] = { n: 0, d: today0() }; ch = true; }
  for (const u in RP) if (!all.has(u)) { delete RP[u]; ch = true; }
  if (ch) rpSave(); return Object.entries(RP).sort((x, y) => x[1].d - y[1].d);
}
const due = () => units().filter(([, r]) => r.d <= today0()).map(([u]) => u);
const uName = u => IDX[parseInt(u) - 1][0], uSpan = u => { const A = unitAy(u), n = IDX[parseInt(u) - 1][2]; if (A.length === n) return 'вся сура'; const g = []; A.forEach(a => { const l = g[g.length - 1]; l && a === l[1] + 1 ? l[1] = a : g.push([a, a]); }); return `${A.length > 1 ? 'аяты' : 'аят'} ${g.map(([x, y]) => x === y ? x : `${x}–${y}`).join(', ')}`; };
const when = d => { const n = d - today0(); return n <= 0 ? 'сегодня' : n === 1 ? 'завтра' : `через ${n} ${plural(n, 'день', 'дня', 'дней')}`; };
function rpCard() {
  const el = $('#rpt'); if (!el) return; const D = due(), all = units();
  el.innerHTML = D.length ? `<section class="td rp"><h2>Повторение</h2>${D.slice(0, 5).map(u => `<button class="rpu" data-u="${u}"><b>${uName(u)}</b><small>${uSpan(u)}</small></button>`).join('')}${D.length > 5 ? `<p>И ещё ${D.length - 5}. Хватит и пяти в день.</p>` : ''}</section>`
    : !location.hash.startsWith('#b-ez') ? '' : `<section class="td rp"><h2>Повторение</h2><p>${all.length ? `На сегодня всё. ${when(all[0][1].d)[0].toUpperCase() + when(all[0][1].d).slice(1)}: ${uName(all[0][0])}, ${uSpan(all[0][0])}.` : 'Выучили аят? Нажмите «Знаю», и завтра он придёт сюда на повторение.'}</p></section>`;
  el.onclick = e => { const b = e.target.closest('[data-u]'); if (b) review(b.dataset.u); };
}
function review(u) { stop(); pk = {}; rvw = u; ezS = 0; tab = 'ez'; const h = 's-' + parseInt(u); if (location.hash === '#' + h) { open = new Set; drawList(); scrollTo(0, 0); } else location.hash = h; }
function answer(ok) {
  const u = rvw, r = RP[u] || { n: 0 }; r.n = ok ? Math.min(r.n + 1, STEP.length - 1) : 0; r.d = today0() + STEP[r.n]; RP[u] = r; rpSave(); if (ok) { stop(); snd(soft); }
  toast(`${uName(u)}: снова ${when(r.d)}`); const n = due()[0]; if (n) review(n); else { rvw = null; stop(); location.hash = ''; }
}
document.addEventListener('click', e => { if (e.target.closest('.tabs button')) rvw = null; }, true);

/* ---------- колокольчик: уведомления на телефон и календарь ---------- */
const botUrl = () => NOTES[0] && !editor() && teach().bot ? `${BOT}?start=${teach().bot}` : BOT;
const PUSH = 'https://duroos-al-quran.bt66dwhwh6.workers.dev/push/', post = (p, b) => fetch(PUSH + p, { method: 'POST', body: JSON.stringify(b) }).then(r => { if (!r.ok) throw Error('Сервер уведомлений не ответил. Попробуйте позже.'); });
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const grp = () => S && S.role && !editor() ? S.g || '' : '';
const pSub = async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; };
async function pushOn() {
  if (await Notification.requestPermission() !== 'granted') throw Error('Телефон не разрешил уведомления. Включите их в настройках телефона для «Уроков Корана».');
  await navigator.serviceWorker.register('sw.js'); const reg = await navigator.serviceWorker.ready;
  let key; try { key = (await (await fetch(PUSH + 'key')).json()).key; } catch { throw Error('Нет связи. Проверьте интернет.'); }
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  try { await post('sub', { sub, g: grp() }); } catch (e) { await sub.unsubscribe().catch(() => {}); throw e; }
  mem.set('push', '1'); mem.set('pg', grp() + today0());
}
async function pushOff() { const sub = await pSub(); mem.set('push', ''); if (sub) { await post('off', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } }
// Раз в день и при входе по коду сверяемся с сервером, чтобы уведомления не потерялись и пришли своей группе.
async function pushSync() { try { if (!mem.get('push') || !canPush() || mem.get('pg') === grp() + today0()) return; const sub = await pSub(); if (sub) { await post('sub', { sub, g: grp() }); mem.set('pg', grp() + today0()); } else mem.set('push', ''); } catch {} }
async function remind() {
  const T = []; for (let h = 4; h < 24; h++) for (const m of ['00', '30']) T.push(`${String(h).padStart(2, '0')}:${m}`);
  const need = IOS && !alone() && !inTg, able = canPush() && !inTg && !need && !window.DEMO; let on = false; if (able) try { on = Notification.permission === 'granted' && !!await pSub(); } catch {}
  openSheet(`${headHtml('Напоминания')}<section class="rm1"><div class="swr"><span><b>Уведомления</b><small id="pst"></small></span>${able ? `<button type="button" class="sw" id="psw" role="switch" aria-checked="${on}" aria-label="Уведомления на телефон"><i></i></button>` : ''}</div>${need ? '<button type="button" class="btn inst">Поставить на экран</button>' : ''}</section>
    <section class="rm1"><div class="swr"><span><b>В календарь</b><small>Каждый день в это время</small></span><select id="rt" aria-label="Во сколько">${T.map(t => `<option ${t === mem.get('rt', '20:00') ? 'selected' : ''}>${t}</option>`).join('')}</select></div><a class="btn line" id="r1" rel="noopener">Добавить в календарь</a></section>`);
  const say = t => { $('#pst').textContent = t; }, st = () => say(on ? 'Включены: телефон напомнит сам' : able ? 'Выключены' : need ? 'На iPhone сначала поставьте сайт на экран, потом откройте его оттуда' : 'Этот браузер их не умеет, есть календарь'); st();
  if (able) $('#psw').onclick = async e => {
    const b = e.currentTarget; if (b.disabled) return; b.disabled = true; say(on ? 'Отключаю…' : 'Включаю…');
    try { await (on ? pushOff() : pushOn()); on = !on; if ($('#pst')) st(); } catch (x) { if ($('#pst')) say(x.message || 'Не получилось. Попробуйте ещё раз.'); }
    b.disabled = false; b.setAttribute('aria-checked', on);
  };
  const set = () => {
    const t = $('#rt').value.replace(':', ''), d = new Date(), z = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T`; mem.set('rt', $('#rt').value);
    const end = `${t.slice(0, 2)}${String(+t.slice(2) + 10).padStart(2, '0')}`, here = location.origin + location.pathname, a = $('#r1');
    // Со значка на экране и из Telegram файл календаря открывает только Safari, иначе страница зависает.
    a.href = IOS ? (alone() || inTg ? 'x-safari-' + here : '') + `napominanie/${t}.ics` : `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Уроки Корана')}&dates=${z}${t}00/${z}${end}00&recur=RRULE:FREQ=DAILY&details=${encodeURIComponent('Время для Корана: ' + here)}`;
    if (!IOS) a.target = '_blank';
  };
  set(); $('#rt').onchange = set;
  if (window.DEMO) $('#r1').onclick = e => { e.preventDefault(); toast('Напоминание работает на настоящем сайте'); };
}
document.addEventListener('click', e => { if (!e.target.closest('.rmd')) return; mem.set('bell', '1'); document.querySelectorAll('.bell').forEach(x => x.classList.remove('nw')); remind(); });
// Сайт мог остаться открытым с вечера: утром карточка обновляется сама.
document.addEventListener('visibilitychange', () => { if (!document.hidden) rpCard(); });

// Заучивание: аят спрятан, видно только первое слово. Выученное помнит телефон ученика.
function drawEz() {
  if (rvw && parseInt(rvw) !== cur) rvw = null;
  const s = cur, L = rvw ? unitAy(rvw) : text[s].map((_, i) => i + 1).filter(a => editor() || has(s, a)), k = L.filter(a => EZ.has(`${s}-${a}`)).length;
  // Сначала вся страница видна, прячут её сами, когда готовы проверить себя.
  if (!rvw && ezS !== s && L.length) { ezS = s; pk = {}; open = new Set(L); ezA = L.find(a => !EZ.has(`${s}-${a}`)) || 0; }
  $('#cnt').textContent = rvw ? `Повторение: ${uSpan(rvw)}` : `выучено ${k} из ${L.length}`;
  $('.tools').innerHTML = L.length ? `<button class="btn" id="hide">${open.size ? 'Спрятать аяты' : 'Показать аяты'}</button>${SIZE}` : SIZE;
  const head = L.length ? `<div class="a b"><div class="t ar" lang="ar">${ayah(s, -1)}</div></div>${hasBism(s) ? `<div class="a b"><div class="t ar" lang="ar">${ayah(s, 0)}</div></div>` : ''}` : '';
  $('#list').innerHTML = (rvw ? '<p class="rph">Прочитайте по памяти, потом откройте и сверьте.</p>' : L.length ? `<div class="meter ez"><i style="width:${k / L.length * 100}%"></i></div><p class="hint ezh">${open.size ? 'Нажмите на аят, и он прочитается.' : 'Читайте по памяти. Нажмите, и откроется следующее слово.'}</p>` : '<p class="soon">Аяты для заучивания скоро появятся.</p>') + head + L.map(a => {
    const kn = EZ.has(`${s}-${a}`), op = open.has(a);
    return `<div class="a ${rvw ? '' : 'pgz'} ${kn ? 'kn' : ''} ${!rvw && ezA === a ? 'sel' : ''} ${has(s, a) ? 'has' : ''} ${P.s === s && P.a === a && !P.k ? 'on' : ''}" data-a="${a}">${has(s, a) ? `<button class="num" aria-label="Слушать аят ${a}">${a}</button>` : `<span class="num">${a}</span>`}<div class="t ar" lang="ar">${op ? ayah(s, a) : ayah(s, a).replace('<canvas ', `<canvas data-h="${pk[a] || 1}" `)}</div>
      <div class="ed two"${rvw || ezA === a ? '' : ' hidden'}>${has(s, a) && op ? '<button class="btn line ls">Слушать</button>' : ''}<button class="btn line see">${op ? 'Спрятать' : 'Открыть'}</button>${rvw ? '' : `<button class="btn ${kn ? '' : 'line'} know" aria-pressed="${kn}">${kn ? 'Знаю ✓' : 'Знаю'}</button>`}</div></div>`;
  }).join('') + (rvw ? `<div class="rpa"><button class="btn" id="ry">Помню</button><button class="btn line" id="rn">${S.g === 'm' ? 'Забыл' : 'Забыла'}</button></div>` : '');
  if (rvw) { $('#ry').onclick = () => answer(true); $('#rn').onclick = () => answer(false); }
  paint($('#list'));
}
function drawRead() {
  const s = cur, ed = editor(), t = text[s], n = voiced(s);
  $('.tools').innerHTML = `${ed ? '<button class="btn" id="many">Загрузить файлы</button>' : `${n ? '<button class="btn" id="hear">Слушать</button>' : ''}<button class="btn line" id="asb">Книгой</button>`}${SIZE}`;
  $('#cnt').textContent = n === t.length ? ayat(n) + (qari(`${s}-1`) ? ` · ${QARI.short}` : '') : `озвучено ${n} из ${t.length}`;
  const row = (a, x) => {
    const h = has(s, a), on = P.s === s && P.a === a && !P.k;
    return `<div class="a ${h ? 'has' : ''} ${a > 0 ? '' : 'b'} ${on ? 'on' : ''}" data-a="${a}">${a > 0 ? (h ? `<button class="num" aria-label="Слушать аят ${a}">${a}</button>` : `<span class="num">${a}</span>`) : ''}
      <div class="t ar" lang="ar">${ayah(s, a)}</div>${ed ? `<div class="ed"><span>${h ? (a < 0 || (!a && akey(s, a) === '1-1') ? 'Звук общий' : qari(akey(s, a)) ? QARI.short : `Звук есть${S.audio[akey(s, a)][1] ? ', ' + time(S.audio[akey(s, a)][1]) : ''}`) : a < 0 ? 'Запишите один раз' : a ? 'Без звука' : 'Возьмётся из Фатихи'}</span><button class="btn line set">${h ? 'Изменить' : 'Поставить звук'}</button></div>` : ''}</div>`;
  };
  let h = row(-1) + (hasBism(s) ? row(0, BISM) : ''), g = 0;
  const gap = to => { if (!g) return; h += `<p class="gap">${g === to ? `Аят ${g} скоро появится` : `Аяты ${g}–${to} скоро появятся`}</p>`; g = 0; };
  t.forEach((x, i) => {
    const a = i + 1;
    if (!ed && !has(s, a)) { g = g || a; return; }
    gap(a - 1); h += row(a, x);
  });
  gap(t.length);
  $('#list').innerHTML = h;
  paint($('#list'));
  if (rev) reveal();
}
function drawNav() {
  const s = cur, ed = editor(), ok = i => i >= 1 && i <= 114 && (ed || (tab === 't' ? true : tab === 'p' ? true : voiced(i)));
  let p = s - 1, q = s + 1; while (p > 0 && !ok(p)) p--; while (q < 115 && !ok(q)) q++;
  $('.nav').innerHTML = `${p > 0 ? `<button class="btn line" data-n="${p}">${IDX[p - 1][0]}</button>` : '<span></span>'}${q < 115 ? `<button class="btn line" data-n="${q}">${IDX[q - 1][0]}</button>` : ''}`;
  $('.nav').onclick = e => { const b = e.target.closest('[data-n]'); if (b) location.hash = 's-' + b.dataset.n; };
}
const time = d => { d = Math.round(d); return `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`; };

/* ---------- Коран книгой ---------- */
// Страницы собраны строка в строку по Мусхафу учительницы. Справа арабская страница, слева её перевод.
let PGS = null, bk = 0, bkSel = null, bkEye = null, bkGo = () => {};
const TRS = {}, TSRC = 'Перевод: Центр переводов «Рувад»<br>Источник: QuranEnc.com, версия 1.0.1';
// Дуа хатма из Мусхафа учительницы: три страницы в конце книги, перевод сделан для этого сайта.
const KHT = [
  `С именем Аллаха, Милостивого, Милующего.
Хвала Аллаху, Господу миров. Добрый исход ждёт богобоязненных, и нет вражды, кроме как к притеснителям. Благословение и мир нашему Посланнику Мухаммаду, его семье и всем его сподвижникам.
Господь наш, прими от нас, ведь Ты Слышащий, Знающий. Прими наше покаяние, о Покровитель наш, ведь Ты Принимающий покаяние, Милующий. Приведи нас к истине и к прямому пути благодатью великого Корана и ради того, кого Ты послал милостью для миров.
Прости нас, о Щедрый. Прости нас, о Милующий. Прости нам грехи по Своей милости и щедрости, о Щедрейший из щедрых.
О Аллах, укрась нас украшением Корана, почти нас почётом Корана, возвысь нас благородством Корана, одень нас в одеяние Корана и введи нас в Рай по заступничеству Корана. Избавь нас от всех бед этого мира и от мучений вечной жизни ради святости Корана. Помилуй всю умму Мухаммада, о Милующий, о Милостивый.
О Аллах, сделай Коран нашим спутником в этой жизни…`,
  `…утешением в могиле, заступником в День воскресения и светом на Сырате, другом на пути в Рай, завесой и преградой от Огня, проводником ко всякому благу, по Твоей милости и щедрости, о Щедрый.
О Аллах, веди нас руководством Корана, спаси нас от Огня почётом Корана, возвысь наши степени достоинством Корана и сотри наши дурные дела чтением Корана, о Обладатель милости и благодеяния.
О Аллах, очисти наши сердца, покрой наши недостатки, исцели наших больных, помоги вернуть наши долги, сделай светлыми наши лица и возвысь наши степени. Помилуй наших отцов и прости наших матерей. Исправь нашу веру и нашу жизнь, рассей единство наших врагов. Сохрани наших близких, наше имущество и наши земли от всех бед, болезней и испытаний. Укрепи наши стопы и помоги нам против неверующих ради святости великого Корана.
О Аллах, донеси награду и свет того, что мы прочли, до души нашего господина Мухаммада, да благословит его Аллах и приветствует, до душ всех его братьев, пророков и посланников, мир им всем, до душ его семьи, детей, жён и сподвижников…`,
  `…последователей и всего его потомства, да будет Аллах доволен ими всеми, до душ наших отцов и матерей, братьев и сестёр, детей и родных, любимых и друзей, учителей и шейхов, всех, кто имеет на нас право, до душ всех верующих мужчин и женщин, мусульман и мусульманок, живых и умерших.
О Исполняющий нужды, о Отвечающий на мольбы, ответь на наше дуа по Твоей милости, о Милостивейший из милостивых.
Мир посланникам, и хвала Аллаху, Господу миров.
Аль-Фатиха.`];
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
async function trans(s) { if (TRS[s]) return; try { const r = await fetch(`quran/t${s}.json`); if (r.ok) TRS[s] = await r.json(); } catch {} }
let bkT = ''; // что открыто в книге: '' арабский, p перевод, t тафсир
const isKh = n => n > PGS.n;
const pageSuras = n => isKh(n) ? [] : [...new Set(PGS.p[n].flatMap(l => l[0] === 'w' ? l[1].map(g => g[0]) : [l[1]]))];
const juzOf = n => Math.max(1, Math.min(30, Math.floor((n - 1) / 20) + 1));
const pageName = n => n ? `стр. ${n}` : 'Фатиха';
async function book(n) {
  if (!PGS) {
    app.innerHTML = '<p class="wait">Открываю Коран…</p>';
    try { const r = await fetch('quran/pages.json'); if (!r.ok) throw 0; PGS = await r.json(); } catch { app.innerHTML = '<p class="wait">Не открылось. Проверьте интернет и обновите страницу.</p>'; return; }
  }
  if (!location.hash.startsWith('#p-')) return;
  n = Math.max(0, Math.min(PGS.p.length - 1, n)); bk = n; bkSel = null; cur = 0;
  document.title = 'Коран · ' + S.title;
  app.innerHTML = `<div class="book"><header class="top"><div class="in row"><button class="ic" id="back" aria-label="На главную">${IC.back}</button><button id="where"><b id="bs"></b><small id="bp"></small></button><button class="link" id="flip"></button></div></header>
    <div id="leafs" dir="rtl" tabindex="0" aria-label="Страницы Корана">${PGS.p.map((_, i) => `<section data-p="${i}" class="pa"></section><section data-p="${i}" class="pt"></section>`).join('')}</div></div>`;
  const L = $('#leafs');
  bkEye = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? leaf(e.target) : e.target.textContent = ''), { root: L, rootMargin: '0px 110% 0px 110%' });
  // Перевод появляется, только когда до него долистали: иначе Safari принимает страницу за статью и включает «Режим чтения».
  const trEye = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? leaf(e.target) : e.target.textContent = ''), { root: L, rootMargin: '0px -2px' });
  // Страницы идут подряд, как в Мусхафе. Перевод и тафсир открываются кнопкой и стоят на месте той же страницы.
  bkT = ''; const first = () => L.children[bkT ? 1 : 0], go = i => { const el = L.children[i * 2 + (bkT ? 1 : 0)]; L.scrollLeft += el.getBoundingClientRect().right - L.getBoundingClientRect().right; };
  bkGo = go; new ResizeObserver(() => L.isConnected && repaintBook()).observe(L);
  go(n); L.querySelectorAll('section').forEach(x => (x.classList.contains('pt') ? trEye : bkEye).observe(x));
  const wide = () => L.clientWidth > first().clientWidth * 1.5;
  let raf = 0;
  const upd = () => {
    raf = 0; if (!L.isConnected) return;
    const i = Math.round(-L.scrollLeft / first().getBoundingClientRect().width); bk = Math.max(0, Math.min(PGS.p.length - 1, i));
    const ss = pageSuras(bk);
    $('#bs').textContent = isKh(bk) ? 'Дуа хатма' : IDX[ss[0] - 1][0]; $('#bp').textContent = isKh(bk) ? `после чтения Корана, ${bk - PGS.n} из 3` : `${pageName(bk)} · джуз ${juzOf(bk)}`;
    $('#flip').textContent = bkT ? 'Читать' : 'Перевод';
    if (!isKh(bk)) pageSuras(bk).forEach(s => trans(s)); // сам перевод готов заранее
    mem.set('page', bk); history.replaceState(null, '', '#p-' + bk);
  };
  L.onscroll = () => { if (!raf) raf = requestAnimationFrame(upd); }; upd();
  $('#back').onclick = () => { location.hash = ''; };
  const mode = m => {
    const n = bk, was = bkT; bkT = m; L.classList.toggle('trm', !!m); go(n); upd();
    if (m && was) L.querySelectorAll('.pt').forEach(x => { if (x.firstChild) leaf(x); });
  };
  $('#flip').onclick = () => mode(bkT ? '' : 'p');
  $('#where').onclick = () => {
    openSheet(`${headHtml('Куда перейти')}<form><label for="pn">Страница<small>От 1 до ${PGS.n}</small></label><input id="pn" name="pn" inputmode="numeric" maxlength="3" autocomplete="off"><label for="ps">Или сура</label><select id="ps" name="ps"><option value="">Выберите суру</option>${IDX.map((x, i) => `<option value="${i + 1}">${i + 1}. ${x[0]}</option>`).join('')}<option value="kh">Дуа хатма</option></select><p class="err" role="alert"></p><div class="stack"><button class="btn">Открыть</button></div></form>`);
    submit($('#sheet form'), async f => { const v = f.ps.value === 'kh' ? PGS.n + 1 : f.ps.value ? PGS.s[f.ps.value - 1] : parseInt(f.pn.value, 10); if (!(v >= 0 && v <= PGS.n + 3)) throw Error('Такой страницы нет.'); closeSheet(); go(v); });
  };
  L.onkeydown = e => { const d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (d) { e.preventDefault(); const w = first().getBoundingClientRect().width * (wide() ? 2 : 1); L.scrollBy({ left: -d * w, behavior: 'smooth' }); } };
  L.onclick = e => {
    const m = e.target.closest('[data-bm]'); if (m) { if (m.dataset.bm !== bkT) mode(m.dataset.bm); return; }
    let k = e.target.closest('[data-k]'); k = k && k.dataset.k;
    if (e.target.tagName === 'CANVAS') { const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, h = (e.target.hit || []).find(b => x >= b[1] && x <= b[2] && y >= b[3] && y <= b[4]); k = h && h[0]; }
    if (!k) return;
    const [s, a] = k.split('-').map(Number);
    bkSel = k; repaintBook();
    if (has(s, a)) play(s, a, true); else if (!bkT) toast('Этот аят ещё не озвучен');
  };
}
function repaintBook() { document.querySelectorAll('.pa .page canvas').forEach(drawPage); document.querySelectorAll('.pt [data-k]').forEach(x => x.classList.toggle('on', x.dataset.k === bkSel)); }
async function leaf(el) {
  const n = +el.dataset.p, ss = pageSuras(n), tr = el.classList.contains('pt'), my = el.tk = (el.tk || 0) + 1;
  el.innerHTML = '<p class="wait">Открываю страницу…</p>';
  try { await Promise.all((isKh(n) && !tr ? [1] : ss).map(s => tr ? bkT === 't' ? muh(s) : trans(s) : loadHand(s))); } catch {}
  if (!el.isConnected || el.tk !== my || !el.firstChild) return;
  if (tr ? ss.some(s => !(bkT === 't' ? MUH : TRS)[s]) : !GL || ss.some(s => !HAND[s])) { el.innerHTML = '<p class="wait">Страница не загрузилась. Проверьте интернет и перелистните ещё раз.</p>'; return; }
  if (!tr) { el.innerHTML = `<div class="page"><canvas role="img" aria-label="Страница ${n}"></canvas></div>`; const c = el.querySelector('canvas'); c.n = n; drawPage(c);
    if (!isKh(n)) { const v = ss.includes(9) || PGS.p[n].some(l => l[0] === 'b') || !n ? -1 : -2, i = document.createElement('button'); i.className = 'ist'; i.innerHTML = ayah(0, v); el.prepend(i); i.querySelectorAll('canvas').forEach(c => { layout(c); draw(c); }); // соседняя страница рисуется заранее
      i.onclick = () => { const g = PGS.p[n].find(l => l[0] === 'w')[1].find(g => !g[2]) || PGS.p[n].find(l => l[0] === 'w')[1][0]; if (has(1, -1)) play(g[0], -1, true); else toast('Аузу ещё не озвучено'); }; }
    return; }
  if (isKh(n)) { el.innerHTML = `<div class="page"><div class="tr" dir="ltr"><h3>Дуа хатма</h3>${KHT[n - PGS.n - 1].split('\n').map(t => `<p>${t}</p>`).join('')}<p class="src">Дуа из Мусхафа издания Diyanet. Перевод сделан для этого сайта</p></div></div>`; return; }
  // Перевод аята стоит на той странице, где аят начинается.
  let h = '', fn = '', seen = 0;
  const one = (s, a) => { const [t, f] = bkT === 't' ? [MUH[s][a - 1] || ''] : TRS[s][a - 1]; if (!t) return; h += `<p data-k="${s}-${a}" class="${bkSel === `${s}-${a}` ? 'on' : ''}"><b>${a}</b> ${esc(t)}</p>`; if (f) fn += `<p>${esc(f)}</p>`; seen++; };
  for (const l of PGS.p[n]) {
    if (l[0] === 'h') h += `<h3>${IDX[l[1] - 1][0]}</h3>`;
    if (l[0] === 'b' && bkT !== 't') h += '<p class="bm">С именем Аллаха, Всемилостивого, Милующего.</p>';
    if (l[0] === 'w') for (const g of l[1]) if (g[2] === 0) one(g[0], g[1]);
  }
  if (!seen) { const g = PGS.p[n].find(l => l[0] === 'w')[1][0]; one(g[0], g[1]); }
  const md = `<div class="bkm" dir="ltr">${[['p', 'Перевод'], ['t', 'Тафсир']].map(([m, t]) => `<button type="button" data-bm="${m}" aria-pressed="${m === bkT}">${t}</button>`).join('')}</div>`;
  el.innerHTML = `<div class="page">${md}<div class="tr" dir="ltr">${h}${fn ? `<div class="fn">${fn}</div>` : ''}<p class="src">${bkT === 't' ? MSRC : TSRC}</p></div></div>`;
  const on = el.querySelector('.tr .on'); if (on) el.scrollTop += on.getBoundingClientRect().top - el.getBoundingClientRect().top - 70; // выбранный аят сразу перед глазами
}
function drawPage(c) {
  const box = c.parentElement, L = PGS.p[c.n], W = box.clientWidth - 30, H0 = box.parentElement.clientHeight - 18 - 16 - (box.previousElementSibling ? box.previousElementSibling.offsetHeight + 6 : 0);
  if (W <= 0) return;
  const tall = l => l[0] === 'h' || l[0] === 'k', units = L.reduce((t, l) => t + (tall(l) ? 2 : 1), 0), few = units < 14;
  const em = Math.min(W / 15.6, few ? 99 : H0 / units / 1.55), lh = few ? em * 2.1 : Math.max(em * 1.72, Math.min(em * 2.1, H0 / units));
  const d = Math.min(devicePixelRatio || 1, 3), H = Math.round(lh * units + em * .3), st = getComputedStyle(document.documentElement), ink = st.getPropertyValue('--ink'), red = st.getPropertyValue('--red');
  c.style.cssText = `display:block;width:${W}px;height:${H}px`; c.width = W * d; c.height = H * d; c.hit = [];
  const g = c.getContext('2d'), M = .95; // место под номер аята
  const word = (w, left, y, e, lit) => { for (const [id, gx, gy, k, r] of w[1]) { const z = k / 1000 * e / 1000 * d; g.setTransform(z, 0, 0, -z, (left + gx / 1000 * e) * d, (y - gy / 1000 * e) * d); g.fillStyle = lit ? INK2 : r === 2 ? '#816c4c' : r ? red : ink; g.fill(shapes[id] = shapes[id] || new Path2D(GL.g[id])); } };
  const flat = () => g.setTransform(d, 0, 0, d, 0, 0);
  let u = 0;
  for (const l of L) {
    const top = u * lh, y = top + lh * .68; u += tall(l) ? 2 : 1;
    if (tall(l)) {
      flat(); const h = lh * 2 - em * .3, t = top + em * .12;
      g.fillStyle = '#1d4577'; g.fillRect(1, t, W - 2, h); g.strokeStyle = '#c0283f'; g.lineWidth = 3; g.strokeRect(5, t + 4, W - 10, h - 8); g.strokeStyle = '#816c4c'; g.lineWidth = 2; g.strokeRect(1, t, W - 2, h);
      for (const sx of [0, 1]) for (const [fx, fy, R, col] of [[.07, .3, 4, '#e8607a'], [.13, .68, 5, '#e8607a'], [.05, .75, 3.4, '#f0a7b2'], [.17, .28, 3.4, '#f0a7b2'], [.1, .5, 2.6, '#3cb3bd']]) { const X = (sx ? 1 - fx : fx) * W, Y = t + fy * h; g.fillStyle = col; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(X + Math.cos(i * 1.047) * R, Y + Math.sin(i * 1.047) * R, R * .62, 0, 7); g.fill(); } g.fillStyle = '#f4dfae'; g.beginPath(); g.arc(X, Y, R * .6, 0, 7); g.fill(); }
      const a = W * .22, q = t + h * .17, z = h * .66, rr = z / 2; g.beginPath(); g.moveTo(a + rr, q); g.lineTo(W - a - rr, q); g.arc(W - a - rr, q + rr, rr, -Math.PI / 2, Math.PI / 2); g.lineTo(a + rr, q + z); g.arc(a + rr, q + rr, rr, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fillStyle = '#6b5738'; g.fill(); g.strokeStyle = '#f0d79c'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#fff6dc'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = `${em * 1.02}px "Amiri Quran"`; g.fillText(l[0] === 'k' ? 'دُعَاءُ خَتْمِ الْقُرْآنِ' : 'سُورَةُ ' + IDX[l[1] - 1][1], W / 2, t + h * .6); continue;
    }
    const it = l[0] === 'b' ? GL.b.map(w => [w, 0]) : l[0] === 'x' ? l[1].map(w => [w, 0]) : l[1].flatMap(([s, a, i, j, e]) => [...HAND[s][a - 1].slice(i, j).map((w, q) => [w, `${s}-${a}`, i + q]), ...(e ? [[a, `${s}-${a}`]] : [])]);
    const wd = x => typeof x === 'number' ? M : x[0] / 1000, sum = it.reduce((t, [x]) => t + wd(x), 0), n = it.length - 1;
    let e = em; if ((sum + n * .1) * e > W) e = W / (sum + n * .1); // тесная строка чуть мельче, как в книге
    let gap = n ? (W - sum * e) / n : 0; if (l[0] === 'b' || few || gap > e * 1.1) gap = Math.min(gap, e * .3);
    let x = (W + sum * e + gap * n) / 2;
    const box1 = {}; { let q = x; for (const [w, k] of it) { const z = wd(w) * e; if (k) { const b = box1[k] = box1[k] || [q, q]; b[1] = q - z; } q -= z + gap; } }
    for (const k in box1) { const b = box1[k]; c.hit.push([k, b[1] - gap / 2, b[0] + gap / 2, top, top + lh]); if (k === bkSel) { flat(); g.fillStyle = '#f8dfa8'; g.fillRect(b[1] - gap / 2, top + lh * .04, b[0] - b[1] + gap, lh * .98); } }
    for (const [w, k, wi] of it) {
      const z = wd(w) * e, lit = wi !== undefined && wi === now.i && k === bkSel && k === `${now.s}-${now.a}`; x -= z;
      if (lit) { flat(); g.fillStyle = LIT; g.beginPath(); const rx = x - Math.min(gap / 2, e * .1), rw = z + Math.min(gap, e * .2); g.roundRect ? g.roundRect(rx, top + lh * .08, rw, lh * .9, e * .2) : g.rect(rx, top + lh * .08, rw, lh * .9); g.fill(); }
      if (typeof w === 'number') { flat(); g.fillStyle = has(...k.split('-').map(Number)) ? '#816c4c' : '#a8936b'; g.beginPath(); g.arc(x + z / 2, y - e * .22, e * .44, 0, 7); g.fill(); g.fillStyle = '#fff6dc'; g.textAlign = 'center'; g.direction = 'ltr'; g.font = `${e * (w > 99 ? .42 : .52)}px "Amiri Quran"`; g.fillText(arNum(w), x + z / 2, y - e * .06); }
      else word(w, x, y, e, lit);
      x -= gap;
    }
  }
}

/* ---------- мягкий тон на «Знаю», «Сделано» и «Помню» ---------- */
let SC = null, sndOn = mem.get('snd', '1') !== '0';
const wake = () => { if (!sndOn) return; try { const A = window.AudioContext || window.webkitAudioContext; SC = SC || new A(); if (SC.state !== 'running') SC.resume().catch(() => {}); } catch {} };
['touchend', 'click', 'keydown'].forEach(e => document.addEventListener(e, wake, { capture: true, passive: true }));
function soft(c, t) { // один короткий тон, не мелодия
  for (const [hz, v, len] of [[440, .055, .8], [880, .012, .45]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02); }
}
// Пока звучит Коран, никаких других звуков.
const snd = fn => { if (!sndOn || !au.paused || !SC || SC.state !== 'running') return; try { fn(SC, SC.currentTime + .01); } catch {} };

// Короткий мягкий щелчок, как у клавиатуры телефона: тихое касание и круглый низкий отклик, вместе 30 миллисекунд.
let clickN = null;
function tok(c, t) {
  if (!clickN || clickN.sampleRate !== c.sampleRate) { const n = c.sampleRate * .03 | 0, d = (clickN = c.createBuffer(1, n, c.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / c.sampleRate / .0022); }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = clickN; f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = .9; g.gain.value = .16; s.connect(f).connect(g).connect(c.destination); s.start(t);
  const o = c.createOscillator(), h = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(1050, t); o.frequency.exponentialRampToValueAtTime(620, t + .02); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(.075, t + .0015); h.gain.exponentialRampToValueAtTime(.0001, t + .028); o.connect(h).connect(c.destination); o.start(t); o.stop(t + .035);
}
document.addEventListener('click', e => {
  if (!sndOn || !e.target.closest('.shelf button,.suras button,#obook,#kab,#back,.t4 button,.ell a,.elb,.eln a,.elx summary,.mn,.rnd>*')) return;
  wake(); if (SC && SC.state !== 'running') SC.resume().then(() => snd(tok), () => {}); else snd(tok);
}, true);

/* ---------- авторы и значок на экране ---------- */
// Instagram учителей: w для женщин, m для мужчин.
const INSTA = { w: 'leyla_umerova_', m: 'emirasan.umerov', e: 'the.fadhakkir' }, insta = g => INSTA[g] ? `https://www.instagram.com/${INSTA[g]}/` : '';
const igl = g => `<a class="iga" href="${insta(g)}" target="_blank" rel="noopener">@${INSTA[g]}</a>`;
// Вкладка «Кто мы»: каждый говорит о себе сам. Менять здесь.
const BIO = [
  ['w', 'Умерова Лейля оджа', 'Магистр теологии и филологии', 'Обучаю чтению Корана за 12 уроков. Готовлю будущих преподавателей Корана.'],
  ['m', 'Умеров Эмир-Асан оджа', 'Учитель Корана, теолог, психолог', 'Обучаю чтению Корана. Консультирую взрослых, детей и подростков, помогаю семьям.'],
  ['e', 'Эльмаза Темиркалиева', 'Дизайн, сайт и бот', 'Основатель проекта']];
const bioCard = ([g, n, t, x]) => `<div class="bio"><b>${n}</b><em>${t}</em><p>${x}</p>${g ? igl(g) : ''}</div>`;
// Учителя на «Кто мы», автор сайта на «О нашей работе».
function whoWe() {
  openSheet(`${headHtml('Кто мы')}<section class="bios"><h3>Идея и задумка</h3>${BIO.slice(0, 2).map(bioCard).join('')}</section><div class="stack"><button class="btn" onclick="closeSheet()">Закрыть</button></div>`);
}
document.addEventListener('click', e => { if (e.target.closest('#who')) whoWe(); });
// Слова учителей на странице «О приложении». Учитель может заменить их своими: NOTES[0].o[1]
const ABOUT = "Ассаляму алейкум ва рахматуллахи ва баракятух, дорогие ученики!\n# Наша мечта\nЭту мечту мы носили в сердце годами. О ней мы просили Аллаха в дуа, когда ещё не знали, как она сбудется.\nМы мечтали, чтобы Коран зазвучал в каждом доме. Чтобы мама учила аят, пока спит её малыш. Чтобы тот, кто живёт далеко, слышал учителя так, будто сидит рядом. Чтобы никто не говорил: «Мне уже поздно».\nГоды шли, а мечта не уходила. Она ждала своего часа.\nИ Аллах открыл для неё дверь.\nСегодня вы держите нашу мечту в руках. Каждый аят здесь мы открываем для вас. И когда вы повторяете его вслед за нами, она сбывается снова.\nМы не знаем вас всех по имени. Но мы просим за вас в каждом дуа.\nЭтот хизмет, наш труд ради Корана, мы делаем как садака джария. Это доброе дело, награда за которое, ин ша Аллах, продолжается и после смерти человека (хадис у Муслима, 1631).\nЗа каждую прочитанную букву Книги Аллаха даётся награда, и она умножается в десять раз (хадис у ат-Тирмизи, 2910).\nПусть каждая буква, которую вы здесь выучите, станет наградой и для вас, и для всех, кто вложил сюда свой труд.\nرَبَّنَا تَقَبَّلۡ مِنَّآ إِنَّكَ أَنتَ ٱلسَّمِيعُ ٱلۡعَلِيمُ | 2:127 | Господь наш! Прими от нас. Поистине, Ты Слышащий, Знающий.\nО Аллах! Прими этот труд и сделай его искренним, только ради Тебя.\nО Аллах! Сделай Коран светом наших сердец, утешением в печали и спутником на всю жизнь.\nО Аллах! Облегчи чтение тому, кому трудно, и дай терпения тому, кто только начинает.\nО Аллах! Сделай каждую выученную здесь букву садакой джария для наших родителей, наших учителей и всех, кто помогал.\nО Аллах! Сделай Коран нашим заступником в Судный день и собери нас вместе в Раю.\nرَبَّنَا ٱغۡفِرۡ لِي وَلِوَٰلِدَيَّ وَلِلۡمُؤۡمِنِينَ يَوۡمَ يَقُومُ ٱلۡحِسَابُ | 14:41 | Господь наш! Прости меня, моих родителей и верующих в День расчёта.\nАмин.\nНе забывайте нас в своих дуа. А то, что выучили, передайте дальше: лучший из вас тот, кто изучает Коран и обучает ему других (хадис у аль-Бухари, 5027).\nС любовью к вам, ваши учителя";
// Внизу страницы входа те же круглые кнопки, что и на главной.
const foot = () => { const c = (a, k, n) => `<button type="button" ${a}><i><svg viewBox="0 0 48 48" aria-hidden="true">${RI[k]}</svg></i>${n}</button>`;
  return `<div class="rnd gtf">${c('id="who"', 'who', 'Кто мы')}${c('id="abt"', 'abt', 'О работе')}${c('class="rmd"', 'rmd', 'Напомнить')}${alone() || inTg ? '' : c('class="inst"', 'inst', 'На экран')}</div>${LNG.pick(S)}`; };
const srcs = () => { const q = QARI.on && S.g === 'm', R = [...(S.src ? [['Пояснения', esc(S.src)]] : []), ['Тафсир', '«Аль-Мухтасар», Центр тафсира, QuranEnc.com'], ['Перевод', 'Центр переводов «Рувад», QuranEnc.com, версия 1.0.1'], ...(q ? [['Чтение', `${QARI.name}, <a href="${QARI.site}" target="_blank" rel="noopener">${QARI.site.replace(/^https:..(www.)?/, '')}</a>`]] : []), ['Почерк', 'Мусхаф, Süleyman Feyzullahoğlu'], ...(q ? [['Слова', 'Quran Word Timings, CC BY 4.0']] : [])];
  return `<dl class="srcl">${R.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`; };
async function about() {
  await lessHand(); const o = NOTES[0] && NOTES[0].o[1], x = o && o.x || ABOUT;
  openSheet(`${headHtml('О нашей работе')}<div class="abx">${less(x)}</div><section class="bios"><h3>Дизайн и составление</h3>${bioCard(BIO[2])}</section>${srcs()}<div class="stack"><button class="btn line" id="sno" aria-pressed="${sndOn}">Мягкий звук: ${sndOn ? 'да' : 'нет'}</button>${editor() ? '<button class="btn line" id="abe">Изменить текст</button>' : ''}<button class="btn" id="abo">Амин</button></div>`);
  $('#sno').onclick = e => { sndOn = !sndOn; mem.set('snd', sndOn ? '1' : '0'); e.target.textContent = `Мягкий звук: ${sndOn ? 'да' : 'нет'}`; e.target.setAttribute('aria-pressed', sndOn); if (sndOn) { wake(); setTimeout(() => snd(soft), 120); } };
  paint(sheet); $('#abo').onclick = closeSheet; const b = $('#abe'); if (b) b.onclick = () => aboutEdit(x);
}
function aboutEdit(x) {
  openSheet(`${headHtml('Изменить обращение')}<form><label for="ax">Текст</label><p class="hint">Строка с # это подзаголовок. Аят пишется так: арабский текст | сура:аят | перевод. Чтобы вернуть первый текст, очистите поле и сохраните.</p><textarea id="ax" name="ax" rows="14" maxlength="6000">${esc(x)}</textarea><p class="err" role="alert"></p><div class="stack"><button class="btn">Сохранить</button></div></form>`);
  submit($('#sheet form'), async f => { const v = f.ax.value.trim(); busy = true; try { const r = await BACK.note(0, 'o', 1, v && v !== ABOUT ? { h: '', x: v } : ''); S.notes = r.notes; S.kinds = r.kinds; } finally { busy = false; } await notes(0); closeSheet(); toast('Сохранено'); });
}
document.addEventListener('click', e => { if (e.target.closest('#abt')) about(); });
const alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
let ask1 = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask1 = e; });
addEventListener('appinstalled', () => { document.querySelectorAll('.inst').forEach(x => x.remove()); toast('Готово! Ищите значок «Уроки Корана» на экране'); });
document.addEventListener('click', async e => {
  if (!e.target.closest('.inst')) return;
  if (ask1) { const q = ask1; ask1 = null; q.prompt(); return; }
  const li = IOS ? ['Откройте этот сайт в <b>Safari</b>.', 'Нажмите <b>Поделиться</b>: квадрат со стрелкой вверх.', 'Выберите <b>На экран «Домой»</b>.', 'Нажмите <b>Добавить</b>.'] : ['Откройте этот сайт в <b>Chrome</b>.', 'Нажмите <b>три точки</b> справа вверху.', 'Выберите <b>Добавить на главный экран</b> или <b>Установить приложение</b>.', 'Нажмите <b>Установить</b>.'];
  openSheet(`${headHtml('Установить на экран')}<div class="ip"><img src="icon-192.png" alt="" width="88" height="88"><b>Уроки Корана</b></div><ol class="il">${li.map(x => `<li>${x}</li>`).join('')}</ol><p class="hint">${window.DEMO ? 'Это пробная версия: такой значок появится на настоящем сайте.' : 'Потом откройте значок и один раз введите свой код.'}</p><div class="stack"><button class="btn" onclick="closeSheet()">Понятно</button></div>`);
});

/* ---------- сегодня: объявления и задание ---------- */
const span = m => m.s ? `${IDX[m.s - 1][0]}${m.a1 ? `, ${m.a1}${m.a2 > m.a1 ? '–' + m.a2 : ''}` : ''}` : '';
const goTask = m => {
  tab = 'read';
  let v = editor(); for (let a = m.a1 || 1; !v && a <= (m.a2 || m.a1 || IDX[m.s - 1][2]); a++) v = has(m.s, a);
  if (v) { jump = m.a1 || 0; location.hash = 's-' + m.s; return; }
  // Голоса ещё нет: открываем эту суру в книге, чтобы ученик не попал на пустую страницу.
  fetch('quran/pages.json').then(r => r.json()).then(j => { PGS = j; const n = m.a1 ? j.p.findIndex(p => p.some(l => l[0] === 'w' && l[1].some(g => g[0] === m.s && g[1] === m.a1))) : j.s[m.s - 1]; location.hash = 'p-' + Math.max(0, n); toast('Голоса пока нет, читайте в книге'); }, () => toast('Не открылось. Проверьте интернет.'));
};
const setDone = (a, on) => { on ? DONE.add(a) : DONE.delete(a); mem.set('done', JSON.stringify([...DONE])); };
const news = () => Object.entries(NOTES[0].o).filter(([k, o]) => k > 1 && o.h && (!o.d || o.d >= day()) && (editor() || !o.g || o.g === S.g)).sort((a, b) => b[0] - a[0]);
// Колокольчик наверху. Красная точка, пока его ни разу не открывали.
// Тасбих и Рамадан маленькими значками наверху. Число у фонарика: сколько дней осталось, а в Рамадан какой сегодня день.
const ramDay = () => { const b = new Date(RAM + 'T00:00'); b.setDate(b.getDate() + Math.max(-1, Math.min(1, +mem.get('rsh', 0) || 0))); return Math.round((new Date(dstr() + 'T00:00') - b) / 864e5) + 1; };
const minis = () => { const d = ramDay(), n = d < 1 ? 1 - d : d <= 30 ? d : '', t = d < 1 ? `До Рамадана ${n} ${plural(n, 'день', 'дня', 'дней')}` : n ? `Рамадан, день ${n}` : 'Мой Рамадан';
  return `<button class="mn" onclick="location.hash='tasbih'" aria-label="Тасбих" title="Тасбих"><svg viewBox="0 0 46 46" aria-hidden="true">${[...Array(12)].map((_, k) => `<circle cx="${(23 + Math.cos(k * .5236 - 1.57) * 15).toFixed(1)}" cy="${(20 + Math.sin(k * .5236 - 1.57) * 15).toFixed(1)}" r="3.6" fill="${k < 5 ? '#a8233a' : '#e6d3a5'}" stroke="#816c4c"/>`).join('')}<path d="M23 38v6" stroke="#816c4c" stroke-width="3" stroke-linecap="round"/></svg></button><button class="mn" onclick="location.hash='ramadan'" aria-label="${t}" title="${t}">${lamp(1, '')}${n ? `<b>${n}</b>` : ''}</button>`; };
const bell = () => `<button class="bell rmd${mem.get('bell') ? '' : ' nw'}" aria-label="Напоминания"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6c-8 0-13 6-13 14 0 11-5 13-5 16h36c0-3-5-5-5-16 0-8-5-14-13-14zM19 41c1 2 3 3 5 3s4-1 5-3"/></svg></button>`;
// Под полкой: учитель и бот.
const RI = {
  rmd: '<path d="M24 7c-7.600 0-12 5.600-12 13 0 10-4.500 12-4.500 15h33c0-3-4.500-5-4.500-15 0-7.400-4.400-13-12-13z"/><path d="M19.500 40c1 2 2.600 3 4.500 3s3.500-1 4.500-3M24 7V3.500"/>',
  wrt: '<path d="M8 40l3-11L32 8l8 8-21 21zM28 12l8 8"/>', tgb: '<path d="M10 9h28a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H24l-9 8v-8h-5a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5zM15 18h18M15 25h11"/>',
  who: '<circle cx="17" cy="16" r="7"/><path d="M4 40c0-9 5-14 13-14s13 5 13 14M31 10a6.5 6.5 0 0 1 0 12.500M35 27c6 1.500 9 6 9 13"/>', abt: '<path d="M24 41C9 31 5 23 7 16c3-8 13-8 17 0 4-8 14-8 17 0 2 7-2 15-17 25z"/>',
  inst: '<rect x="12" y="4" width="24" height="40" rx="5"/><path d="M24 15v14M17 22h14"/>' };
function lks() {
  const t = NOTES[0] && !editor() ? teach() : {}, c = (k, n, a = '') => a ? `<a id="${k}" href="${a}" target="_blank" rel="noopener">${ri(k)}${n}</a>` : `<button type="button" ${k === 'inst' ? 'class="inst"' : `id="${k}"`}>${ri(k)}${n}</button>`, ri = k => `<i><svg viewBox="0 0 48 48" aria-hidden="true">${RI[k]}</svg></i>`;
  return `<div id="lks">${t.n ? `<p>Ваш учитель: <b>${esc(t.n)}</b></p>` : ''}<div class="rnd">${t.tel ? c('wrt', 'Написать') : ''}${inTg ? '' : c('tgb', 'Бот', botUrl())}${c('who', 'Кто мы')}${c('abt', 'О работе')}${alone() || inTg ? '' : c('inst', 'На экран')}</div>${editor() ? '' : LNG.pick(S)}</div>`;
}
document.addEventListener('click', e => { if (e.target.closest('#wrt')) tell(Object.keys(NOTES[0].z).map(Number).sort((a, b) => b - a).find(x => DONE.has(x))); });
async function today() {
  try { await notes(0); } catch { return; }
  const el = $('#today'); if (!el) return;
  const lk = $('#lks'); if (lk) lk.outerHTML = lks();
  const ed = editor(), N = news(), ann = N.map(([k, o]) => `<div class="ann"${ed ? ` data-o="${k}"` : ''}><b>${o.g ? (o.g === 'm' ? 'Мужчинам' : 'Женщинам') : 'Объявление'}</b><p>${esc(o.h)}</p>${ed ? '<button class="link2">Изменить</button>' : ''}</div>`).join('');
  if (ed) { el.innerHTML = `${ann}<button class="btn line wide" id="nann">Написать объявление</button>`; el.onclick = e => { const o = e.target.closest('[data-o]'); if (o) announce(o.dataset.o); else if (e.target.closest('#nann')) announce(); }; return; }
  const Z = NOTES[0].z, L = tasks().map(Number).sort((a, b) => b - a), T = L.filter(a => !DONE.has(a)).slice(0, 2), sent = L.length && !T.length;
  const task = a => { const m = Z[a]; return `<div class="tk" data-a="${a}"><b>${esc(m.h)}</b>${m.x ? `<p>${esc(m.x)}</p>` : ''}<div class="tb">${m.s ? '<button class="btn go">Начать</button>' : ''}<button class="btn line dn">Сделано</button>${m.q || m.u ? '<button class="btn line mr">Подробнее</button>' : ''}</div></div>`; };
  el.innerHTML = `${ann}<section class="td"><h2>Сегодня</h2>${T.length ? T.map(task).join('') : sent ? `<p>Все задания сделаны. Ма ша Аллах!</p><div class="tb"><button class="btn say">Сообщить учителю</button></div>` : has(1, 1) ? '<p>Послушайте <span style="white-space:nowrap">Аль-Фатиху</span> и повторите за&nbsp;голосом, аят за&nbsp;аятом.</p><div class="tb"><button class="btn fst">Начать</button></div>' : '<p>Первый урок скоро появится, ин ша Аллах.</p>'}</section>`;
  el.onclick = e => {
    const t = e.target.closest('.tk'), a = t && +t.dataset.a;
    if (e.target.closest('.go')) return goTask(Z[a]);
    if (e.target.closest('.mr')) { unf.add('z' + a); location.hash = 'f-z'; return; }
    if (e.target.closest('.dn')) { setDone(a, true); snd(soft); today(); return tell(a); }
    if (e.target.closest('.say')) return tell(L[0]);
    if (e.target.closest('.fst')) { jump = 0; location.hash = 's-1'; }
  };
}
function announce(id) {
  const o = id ? NOTES[0].o[id] : { h: '', d: '', g: '' };
  openSheet(`${headHtml('Объявление')}<form><label for="at">Текст</label><textarea id="at" name="at" rows="4" maxlength="400" placeholder="Завтра урока нет" required>${esc(o.h)}</textarea><div class="two2"><div><label for="ag">Кому</label><select id="ag" name="ag"><option value="">Всем</option><option value="w" ${o.g === 'w' ? 'selected' : ''}>Женщинам</option><option value="m" ${o.g === 'm' ? 'selected' : ''}>Мужчинам</option></select></div><div><label for="ad">Показывать до</label><input id="ad" name="ad" type="date" value="${o.d || ''}" min="${day()}"></div></div><p class="hint">Без даты объявление висит, пока вы его не удалите.</p><p class="err" role="alert"></p><div class="stack"><button class="btn">Опубликовать</button>${id ? '<button type="button" class="btn lineRed" id="del">Удалить</button>' : ''}</div></form>`);
  const go = async v => { busy = true; try { const r = await BACK.note(0, 'o', id || Date.now(), v); S.notes = r.notes; S.kinds = r.kinds; } finally { busy = false; } closeSheet(); today(); };
  submit($('#sheet form'), async f => { const h = f.at.value.trim(); if (!h) throw Error('Напишите текст.'); await go({ h, d: f.ad.value, g: f.ag.value }); toast('Опубликовано. У учеников через 1–2 минуты'); });
  const b = $('#del'); if (b) b.onclick = async () => { b.disabled = true; try { await go(''); toast('Удалено'); } catch (x) { b.disabled = false; $('#sheet .err').textContent = x.message; } };
}
// Ученик сообщает о сделанном обычным сообщением: сайт сам ничего о нём не отправляет.
// Бот: ученик по ссылке своей группы сразу получает напоминания. Внутри самого Telegram карточка не нужна.
const BOT = 'https://t.me/duroos_alquran_bot', inTg = (() => { let t = /tgWebApp/.test(location.hash) || !!window.TelegramWebviewProxy; try { if (t) sessionStorage.tg = 1; else t = !!sessionStorage.tg; } catch {} return t; })();
const leyla = t => t && t.n ? { ...t, n: t.n.replace(/^(Умерова )?Лиля/, '$1Лейля').replace(/ (Руштиевна|Сабриевич)$/, ' оджа') } : t; // имена, как их знают ученики
const teach = () => leyla((NOTES[0].o[0] || {})[S.g === 'm' ? 'm' : 'w']) || {};
const waUrl = (tel, t) => `https://wa.me/${(tel || '').replace(/\D/g, '')}?text=${encodeURIComponent(t)}`;
const MSG = { // готовые письма учителю: название кнопки и текст
  z: ['Задание готово', (f, m) => `Домашнее задание${m.h ? ` «${m.h}»` : ''}${span(m) ? ` (${span(m)})` : ''} выполнено. Проверьте, пожалуйста, когда вам будет удобно.`],
  r: ['Проверьте чтение', () => 'Отправляю голосовое сообщение с моим чтением. Послушайте, пожалуйста, и подскажите, где мои ошибки.'],
  q: ['Есть вопрос', () => 'У меня вопрос по уроку: '],
  n: ['Не смогу прийти', f => `Сегодня я не смогу быть на уроке. Простите, пожалуйста. Подскажите, что мне ${f ? 'выучить самой' : 'выучить самому'}.`]
};
const LT = s => s.split('\n').map(l => LNG.t(l.trim()) + (/ $/.test(l) ? ' ' : '')).join('\n');
function tell(a, kind) {
  const m = NOTES[0].z[a] || {}, { tel, n: tn } = teach(), f = S.g !== 'm'; let k = kind || 'z', own = false;
  const txt = n => LT(`Ассаляму алейкум, оджам!${n ? `\nЭто ${n}${n.endsWith('.') ? '' : '.'}` : ''}\n${MSG[k][1](f, m)}${k === 'q' ? '' : '\nПусть Аллах будет доволен вами!'}`);
  openSheet(`${headHtml('Написать учителю')}${tn ? `<p class="hint">Кому: ${esc(tn)}</p>` : ''}<div class="chips ms">${Object.keys(MSG).map(x => `<button data-k="${x}" aria-pressed="${x === k}">${MSG[x][0]}</button>`).join('')}</div><label for="mn">Ваше имя</label><input id="mn" maxlength="40" autocomplete="off" value="${esc(mem.get('me', ''))}" placeholder="Например: Амина"><label for="mt">Сообщение<small>Можно поправить своими словами.</small></label><textarea id="mt" rows="6"></textarea><div class="stack"><a class="btn" id="wa" target="_blank" rel="noopener">Открыть WhatsApp</a><button class="btn line" id="cpy">Скопировать</button><button class="t2" id="lat">Позже</button></div>`);
  const upd = () => { $('#wa').href = waUrl(tel, $('#mt').value); }, put = () => { $('#mt').value = txt($('#mn').value.trim()); own = false; upd(); }; put();
  $('.ms').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; k = b.dataset.k; $('.ms').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); put(); };
  $('#mn').oninput = e => { mem.set('me', e.target.value.trim()); if (!own) put(); };
  $('#mt').oninput = () => { own = true; upd(); }; $('#lat').onclick = closeSheet; $('#wa').onclick = () => setTimeout(closeSheet, 300);
  $('#cpy').onclick = async () => { const x = $('#mt'); try { await navigator.clipboard.writeText(x.value); } catch { x.select(); document.execCommand('copy'); } toast('Скопировано'); };
}

/* ---------- кабинет учителя ---------- */
let TB = null, kv = 'list', km = 0, kg = 'w';
const WHAT = { r: 'Чтение', e: 'Наизусть', j: 'Таджвид', z: 'Задание' };
const day = (x = new Date) => new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dm2 = q => `${+q.slice(8)}.${q.slice(5, 7)}`;
const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const ofP = (id, mon) => Object.entries(TB.m).filter(([, m]) => m.p === id && (!mon || m.d.startsWith(mon))).map(([k, m]) => ({ k, ...m })).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : a.k < b.k ? 1 : -1);
const avg = L => { const g = L.filter(m => m.g); return g.length ? g.reduce((t, m) => t + m.g, 0) / g.length : 0; };
const num1 = x => x ? x.toFixed(1).replace('.', ',') : '–';
const visits = L => { const o = {}; L.forEach(m => { o[m.d] = o[m.d] || m.v !== 0; }); const v = Object.values(o); return [v.filter(Boolean).length, v.length]; };
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
async function tSave(ops) { busy = true; try { TB = await BACK.tabelSave(ops); } finally { busy = false; } }
async function cabinet() {
  document.title = 'Ученики · ' + S.title;
  app.innerHTML = `<div class="sura kabn"><header class="top"><div class="in row"><button class="ic" id="back" aria-label="На главную">${IC.back}</button><div><h1>Ученики</h1><p class="sum" id="cnt"></p></div><span class="ic"></span></div></header><main id="km"><p class="wait">Открываю табель…</p></main></div>`;
  $('#back').onclick = () => { location.hash = ''; }; scrollTo(0, 0);
  try {
    const st = await BACK.tabelState(); if (location.hash !== '#u') return;
    if (st !== 'ok') return tPass(st === 'new');
    TB = await BACK.tabel();
    // Открываем месяц последнего урока: в начале месяца табель не выглядит пустым.
    const ld = Object.values(TB.m).map(m => m.d).sort().pop(), nw = day(); km = ld ? Math.min(0, (+ld.slice(0, 4) - +nw.slice(0, 4)) * 12 + +ld.slice(5, 7) - +nw.slice(5, 7)) : 0;
    if (location.hash === '#u') drawKab();
  } catch (x) { if ($('#km')) $('#km').innerHTML = `<p class="wait">${esc(x.message)}</p>`; }
}
function tPass(isNew) {
  $('#km').innerHTML = `<form class="tp"><h2>${isNew ? 'Придумайте пароль табеля' : 'Пароль табеля'}</h2><p class="hint">${isNew ? 'Имена и оценки будут закрыты этим паролем. Ученики их не увидят. Запишите его: восстановить пароль нельзя.' : 'Введите его один раз на этом телефоне.'}</p><input name="pw" autocomplete="off" aria-label="Пароль табеля" placeholder="От 10 знаков" required><p class="err" role="alert"></p><div class="stack"><button class="btn">${isNew ? 'Создать табель' : 'Открыть'}</button></div></form>`;
  submit($('#km form'), async f => { await BACK.tabelOpen(f.pw.value); await cabinet(); });
}
function tNew() {
  openSheet(`${headHtml('Новый пароль табеля')}<form><input name="pw" autocomplete="off" aria-label="Новый пароль табеля" placeholder="От 10 знаков" required><p class="hint">Запишите его: восстановить пароль нельзя. Ученики и оценки останутся на месте.</p><p class="err" role="alert"></p><div class="stack"><button class="btn">Сохранить</button></div></form>`);
  submit($('#sheet form'), async f => { await BACK.tabelPass(f.pw.value); closeSheet(); toast('Пароль табеля изменён'); });
}
function drawKab() {
  const all = Object.entries(TB.p).map(([id, p]) => ({ id, ...p })).sort((a, b) => a.n.localeCompare(b.n, 'ru')), both = all.some(p => p.g === 'm') && all.some(p => p.g !== 'm');
  if (!both) kg = all.length && all[0].g === 'm' ? 'm' : 'w';
  const L = all.filter(p => (p.g === 'm' ? 'm' : 'w') === kg), now = new Date, mo = new Date(now.getFullYear(), now.getMonth() + km, 1), mon = day(mo).slice(0, 7);
  $('#cnt').textContent = all.length ? `${all.length} ${plural(all.length, 'ученик', 'ученика', 'учеников')}` : 'пока пусто';
  const top = `<div class="seg"><button data-v="list" aria-pressed="${kv === 'list'}">Ученики</button><button data-v="tab" aria-pressed="${kv === 'tab'}">Табель</button></div>${both ? `<div class="chips"><button data-g="w" aria-pressed="${kg === 'w'}">Женщины</button><button data-g="m" aria-pressed="${kg === 'm'}">Мужчины</button></div>` : ''}`;
  const act = `<div class="tools"><button class="btn" id="les" ${L.length ? '' : 'disabled'}>Отметить урок</button><button class="btn line" id="newp">Добавить ученика</button></div>`;
  let h = '';
  const blank = n => Array.from({ length: Math.max(1, 5 - n) }, (_, i) => `<button class="pc bl" data-new="1"><span class="av">${n + i + 1}</span><span class="pn"><b>Впишите имя</b></span><span class="pa2"><strong>–</strong></span></button>`).join('');
  if (!all.length && kv === 'tab') h = `<div class="mn"><span></span><b>${MON[mo.getMonth()]} ${mo.getFullYear()}</b><span></span></div><div class="tw"><table><thead><tr><th>Имя</th>${'<th></th>'.repeat(5)}<th>Ср.</th></tr></thead><tbody>${`<tr data-new="1"><th scope="row" class="bl">Имя</th>${'<td></td>'.repeat(5)}<td class="av2"></td></tr>`.repeat(5)}</tbody></table></div>`;
  else if (kv === 'list') h = L.map(p => {
    const M = ofP(p.id), g = M.find(m => m.g), w = M.find(m => m.w && (m.k2 === 'r' || m.k2 === 'e')), [a, b] = visits(M), days = g ? Math.floor((new Date(day()) - new Date(g.d)) / 864e5) : -1;
    return `<button class="pc" data-p="${p.id}"><span class="av">${esc(p.n[0])}</span><span class="pn"><b>${esc(p.n)}</b><small>${w ? esc(w.w) : g ? `${WHAT[g.k2]}, ${dm2(g.d)}` : 'Ещё нет оценок'}</small>${days > 7 ? `<em>Без оценок ${days} ${plural(days, 'день', 'дня', 'дней')}</em>` : ''}</span><span class="pa2"><strong>${num1(avg(M))}</strong><small>${b ? `был ${a} из ${b}` : ''}</small></span></button>`.replace('был ', kg === 'w' ? 'была ' : 'был ');
  }).join('') + blank(L.length);
  else {
    const ds = [...new Set(Object.values(TB.m).filter(m => m.d.startsWith(mon) && L.some(p => p.id === m.p)).map(m => m.d))].sort();
    const cell = (p, q) => { const M = ofP(p.id, q); if (!M.length) return '<td></td>'; const g = M.filter(m => m.g).map(m => m.g); return `<td class="${g.length ? 'g' + Math.min(...g) : 'gn'}">${g.length ? g.reverse().join(' ') : M.some(m => m.v === 0) ? 'н' : '•'}</td>`; };
    h = `<div class="mn"><button class="ic" data-m="-1" aria-label="Прошлый месяц">${IC.back}</button><b>${MON[mo.getMonth()]} ${mo.getFullYear()}</b><button class="ic nxm" data-m="1" aria-label="Следующий месяц" ${km >= 0 ? 'disabled' : ''}>${IC.back}</button></div>` +
      (ds.length ? `<div class="tw"><table><thead><tr><th>Имя</th>${ds.map(q => `<th>${+q.slice(8)}</th>`).join('')}<th>Ср.</th></tr></thead><tbody>${L.map(p => `<tr data-p="${p.id}"><th scope="row">${esc(p.n)}</th>${ds.map(q => cell(p, q)).join('')}<td class="av2">${num1(avg(ofP(p.id, mon)))}</td></tr>`).join('')}</tbody></table></div><p class="hint lg">н: не было на уроке. Точка: урок без оценки.</p>` : '<p class="soon">В этом месяце уроков пока нет.</p>');
  }
  $('#km').innerHTML = top + act + (window.DEMO ? '<p class="hint dm">Пробная версия: записи хранятся только на этом телефоне.</p>' : '') + `<div id="kl">${h}</div>${window.DEMO ? '' : '<p class="foot"><button type="button" id="tpw">Сменить пароль табеля</button></p>'}`;
  if ($('#tpw')) $('#tpw').onclick = tNew;
  const tw = $('.tw'); if (tw) tw.scrollLeft = 9999;
  $('#km').onclick = e => {
    const q = x => e.target.closest(x), v = q('[data-v]'), g = q('[data-g]'), m = q('[data-m]'), p = q('[data-p]');
    if (v) { kv = v.dataset.v; return drawKab(); }
    if (g) { kg = g.dataset.g; return drawKab(); }
    if (m) { km = Math.min(0, km + +m.dataset.m); return drawKab(); }
    if (q('#newp') || q('[data-new]')) return pupil();
    if (q('#les')) return lessonDay(L);
    if (p) card(p.dataset.p);
  };
}
function pupil(id) {
  const p = id ? TB.p[id] : { n: '', g: kg, o: '' };
  openSheet(`${headHtml(id ? 'Изменить' : 'Новый ученик')}<form><label for="pn">Имя<small>${id ? 'Хватит имени и первой буквы фамилии.' : 'Можно сразу несколько, каждое с новой строки.'}</small></label>${id ? `<input id="pn" name="pn" maxlength="40" autocomplete="off" value="${esc(p.n)}" required>` : '<textarea id="pn" name="pn" rows="4" maxlength="2000" required></textarea>'}<label for="pg">Группа</label><select id="pg" name="pg"><option value="w">Женщины</option><option value="m" ${p.g === 'm' ? 'selected' : ''}>Мужчины</option></select><label for="po">Заметка для себя</label><textarea id="po" name="po" rows="3" maxlength="500">${esc(p.o || '')}</textarea><p class="err" role="alert"></p><div class="stack"><button class="btn">Сохранить</button>${id ? '<button type="button" class="btn lineRed" id="del">Удалить вместе с оценками</button>' : ''}</div></form>`);
  submit($('#sheet form'), async f => { const n = f.pn.value.split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean); if (!n.length) throw Error('Напишите имя.'); await tSave(n.map(x => ['p', id || nid(), { n: x, g: f.pg.value, o: f.po.value.trim() }])); kg = f.pg.value; closeSheet(); drawKab(); toast('Сохранено'); });
  const b = $('#del'); if (b) b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.className = 'btn red'; b.textContent = 'Точно удалить? Нажмите ещё раз'; return; }
    b.disabled = true; try { await tSave([['p', id, null], ...ofP(id).map(m => ['m', m.k, null])]); closeSheet(); drawKab(); toast('Удалено'); } catch (x) { b.disabled = false; $('#sheet .err').textContent = x.message; }
  };
}
const GR = [[5, '5'], [4, '4'], [3, '3'], [2, '2'], [0, 'н']];
const grs = `<div class="gr" role="group">${GR.map(([v, t]) => `<button type="button" data-gr="${v}" aria-pressed="false" aria-label="${v ? 'Оценка ' + v : 'Не было'}">${t}</button>`).join('')}</div>`;
const pick = root => { root.addEventListener('click', e => { const b = e.target.closest('[data-gr]'); if (!b) return; const on = b.getAttribute('aria-pressed') === 'true'; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b && !on)); }); };
const got = el => { const b = el.querySelector('[data-gr][aria-pressed=true]'); return b ? +b.dataset.gr : null; };
const whatSel = `<select id="wk" name="wk">${Object.entries(WHAT).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`;
// Весь урок одним экраном: дата, что сдавали и оценка напротив каждого имени.
function lessonDay(L) {
  openSheet(`${headHtml('Отметить урок')}<form><div class="two2"><div><label for="ld">Дата</label><input id="ld" name="ld" type="date" value="${day()}" max="${day()}" required></div><div><label for="wk">Что сдавали</label>${whatSel}</div></div><label for="lw">Что именно</label><input id="lw" name="lw" maxlength="80" autocomplete="off" placeholder="Аль-Мульк, 1–5"><div class="ll">${L.map(p => `<div data-p="${p.id}"><b>${esc(p.n)}</b>${grs}</div>`).join('')}</div><p class="hint">н: не было. Кого не отметили, тот в табель не попадёт.</p><p class="err" role="alert"></p><div class="stack"><button class="btn">Сохранить урок</button></div></form>`);
  pick(sheet.firstChild);
  submit($('#sheet form'), async f => {
    const ops = [...document.querySelectorAll('.ll>div')].map(x => [x.dataset.p, got(x)]).filter(x => x[1] !== null).map(([p, g]) => ['m', nid(), { p, d: f.ld.value, k2: f.wk.value, w: g ? f.lw.value.trim() : '', g, v: g ? 1 : 0, c: '' }]);
    if (!ops.length) throw Error('Поставьте отметку хотя бы одному ученику.');
    await tSave(ops); closeSheet(); drawKab(); toast(`Урок сохранён: ${ops.length} ${plural(ops.length, 'отметка', 'отметки', 'отметок')}`);
  });
}
function card(id) {
  const p = TB.p[id], M = ofP(id), [a, b] = visits(M), n = M.filter(m => m.g).length;
  openSheet(`${headHtml(esc(p.n))}<div class="st"><div><strong>${num1(avg(M))}</strong><span>средняя</span></div><div><strong>${a}<i>/${b}</i></strong><span>уроков</span></div><div><strong>${n}</strong><span>${plural(n, 'оценка', 'оценки', 'оценок')}</span></div></div>${p.o ? `<p class="nt">${esc(p.o)}</p>` : ''}<div class="stack"><button class="btn" id="add1">Поставить оценку</button><button class="btn line" id="rep1">Отправить отчёт</button></div><div class="hs">${M.map(m => `<button data-k="${m.k}"><span class="gb g${m.g || 'n'}">${m.g || 'н'}</span><span><b>${m.v === 0 ? 'Не было на уроке' : `${WHAT[m.k2] || ''}${m.w ? ': ' + esc(m.w) : ''}`}</b><small>${dm2(m.d)}${m.c ? ' · ' + esc(m.c) : ''}</small></span></button>`).join('') || '<p class="soon">Оценок пока нет.</p>'}</div><button class="t2" id="edp">Изменить имя или заметку</button>`);
  $('#add1').onclick = () => mark1(id); $('#rep1').onclick = () => report(id); $('#edp').onclick = () => pupil(id);
  $('.hs').onclick = e => { const x = e.target.closest('[data-k]'); if (x) mark1(id, x.dataset.k); };
}
function mark1(id, k) {
  const m = k ? TB.m[k] : { d: day(), k2: 'r', w: '', c: '', g: null, v: 1 };
  openSheet(`${headHtml(esc(TB.p[id].n))}<form>${grs}<div class="two2"><div><label for="ld">Дата</label><input id="ld" name="ld" type="date" value="${m.d}" max="${day()}" required></div><div><label for="wk">Что сдали</label>${whatSel}</div></div><label for="lw">Что именно</label><input id="lw" name="lw" maxlength="80" autocomplete="off" placeholder="Аль-Мульк, 1–5" value="${esc(m.w)}"><label for="lc">Над чем поработать</label><textarea id="lc" name="lc" rows="3" maxlength="300">${esc(m.c || '')}</textarea><p class="err" role="alert"></p><div class="stack"><button class="btn">Сохранить</button>${k ? '<button type="button" class="btn lineRed" id="del">Удалить оценку</button>' : ''}</div></form>`);
  pick(sheet.firstChild); $('#wk').value = m.k2 || 'r';
  if (k) { const b = $(`.gr [data-gr="${m.g || 0}"]`); if (b) b.setAttribute('aria-pressed', true); }
  const back = () => { drawKab(); card(id); };
  submit($('#sheet form'), async f => { const g = got(sheet); if (g === null) throw Error('Выберите оценку или «н», если не было.'); await tSave([['m', k || nid(), { p: id, d: f.ld.value, k2: f.wk.value, w: f.lw.value.trim(), g, v: g ? 1 : 0, c: f.lc.value.trim() }]]); back(); toast('Сохранено'); });
  const b = $('#del'); if (b) b.onclick = async () => { b.disabled = true; try { await tSave([['m', k, null]]); back(); toast('Удалено'); } catch (x) { b.disabled = false; $('#sheet .err').textContent = x.message; } };
}
// Отчёт уходит обычным сообщением: сайт учеников табель не показывает.
function report(id) {
  const p = TB.p[id], mon = day().slice(0, 7), M = ofP(id, mon), [a, b] = visits(M), g = M.filter(m => m.g), l = g.find(m => m.w), c = M.find(m => m.c);
  const t = [`Ассаляму алейкум! ${p.n}, итоги за ${MON[+mon.slice(5) - 1]}:`, '', `Уроки: ${a} из ${b}`, `Средняя оценка: ${num1(avg(M))}`, l ? `Последнее: ${WHAT[l.k2].toLowerCase()}, ${l.w}, оценка ${l.g}` : '', c ? `Над чем поработать: ${c.c}` : '', '', 'Пусть Аллах облегчит учёбу и примет старания!'].filter((x, i, A) => x || (i && A[i - 1])).join('\n');
  openSheet(`${headHtml('Отчёт')}<label for="rt">Можно поправить перед отправкой</label><textarea id="rt" rows="12">${esc(t)}</textarea><div class="stack"><button class="btn" id="snd">Отправить</button><button class="btn line" id="cpy">Скопировать</button></div>`);
  const cp = async () => { const x = $('#rt'); try { await navigator.clipboard.writeText(x.value); } catch { x.select(); document.execCommand('copy'); } toast('Скопировано. Вставьте в WhatsApp или Telegram'); };
  $('#cpy').onclick = cp; $('#snd').onclick = async () => { if (!navigator.share) return cp(); try { await navigator.share({ text: $('#rt').value }); } catch (e) { if (e.name !== 'AbortError') cp(); } };
}

/* ---------- плеер ---------- */
const au = new Audio(), pre = new Audio(); au.preload = pre.preload = 'auto';
let dm = false;
au.onerror = () => {
  if (!au.src.startsWith(QARI.base)) return;
  if (window.DEMO) { if (!dm) { dm = true; toast(`Здесь вместо голоса тишина. На сайте прочитает ${QARI.short}`); } au.src = 'tishina.mp3'; au.play().catch(() => {}); return; }
  toast('Чтение не загрузилось. Проверьте интернет.'); stop(); mark();
};
const P = { s: 0, a: -9, k: '', left: 0, rep: +mem.get('rep', 1), speed: +mem.get('speed', 1) };
const REPS = [1, 3, 5, 10, 0], SPEEDS = [1, 1.5, 2, .7, .85];
// Спрятанный аят молчит. Нажатие показывает следующее слово: прочитать по памяти и сверить. После последнего снова прячется.
function peek(s, a) {
  stop(); const n = (wordsOf(s, a) || []).length, q = (pk[a] || 1) + 1; pk[a] = q > n ? 1 : q;
  if (!rvw && ezA !== a) { ezA = a; return refresh(s); }
  mark(); const c = $(`.a[data-a="${a}"] canvas[data-v]`); if (c) { c.dataset.h = pk[a]; draw(c); }
}
// Заучивание: спрятанный аят не звучит совсем. Чтение по порядку останавливается перед ним.
const mute = (s, a) => tab === 'ez' && cur === s && a > 0 && !open.has(a) && !!$('#hide');
function play(s, a, toggle, k = '') {
  if (!k && mute(s, a)) return peek(s, a);
  if (toggle && P.s === s && P.a === a && P.k === k && au.src && !au.src.endsWith('silent.mp3')) return au.paused ? au.play().catch(noPlay) : au.pause();
  P.s = s; P.a = a; P.k = k; P.left = k ? 1 : P.rep;
  start(akey(s, a, k), s, a, k);
  if (a > 0 && !k) mem.set('last', `${s}-${a}`);
  mark(true); drawBar();
}
// Звук сначала скачивается и расшифровывается. Айфон разрешает играть только по нажатию,
// поэтому в момент нажатия плеер «открывается» тишиной, а потом получает настоящий звук.
let turn = 0, opened = false;
async function start(k, s, a, kd) {
  const my = ++turn, got = qari(k) || BACK.ready(k), run = u => { au.src = u; au.defaultPlaybackRate = au.playbackRate = P.speed; au.play().then(() => { opened = true; }, noPlay); };
  if (kd) { TM = null; lightOff(); }
  if (got) { run(got); if (!kd) tune(s, a, k, got, my); }
  else {
    if (!opened) { au.src = 'silent.mp3'; au.play().then(() => { opened = true; }, () => {}); } else au.pause();
    try { const u = await BACK.url(k); if (my !== turn) return; run(u); if (!kd) tune(s, a, k, u, my); }
    catch (e) { if (my === turn) { au.pause(); toast(e.message); drawBar(); } return; }
  }
  // Следующий аят готовится заранее, чтобы не было паузы.
  if (kd) return;
  for (let n = a + 1; n <= IDX[s - 1][2]; n++) if (has(s, n)) { const q = qari(akey(s, n)); if (q) { pre.src = q; } else BACK.url(akey(s, n)).catch(() => {}); break; }
}
function noPlay(e) { if (e && e.name === 'AbortError' || au.src.startsWith(QARI.base) && au.error || !P.s) return; toast('Звук не запустился. Нажмите ещё раз или проверьте интернет.'); drawBar(); }
function stop() { turn++; TM = null; lightOff(); au.pause(); au.removeAttribute('src'); P.s = 0; P.a = -9; bar.hidden = true; document.body.classList.remove('pl'); reveal(true); rev = null; }
// Постепенное чтение: после кнопки «Слушать» каждый аят появляется, когда до него дошёл голос.
let rev = null;
function reveal(end) {
  const l = $('#list'), b = $('#hear'); if (!l || tab !== 'read' || !rev) return;
  if (end || rev.s !== cur) rev = null; else rev.a = Math.max(rev.a, P.s === cur ? P.a : -9);
  l.classList.toggle('rv', !!rev);
  l.querySelectorAll('.a[data-a]').forEach(x => {
    const h = !!rev && +x.dataset.a > rev.a, was = x.classList.contains('hid'); x.classList.toggle('hid', h);
    if (was && !h) { x.classList.toggle('new', !!rev); paint(x); }
  });
  if (b) b.textContent = rev ? 'Открыть всё' : 'Слушать';
}
function mark(scroll) {
  if (P.s) reveal();
  document.querySelectorAll('.a.on').forEach(x => x.classList.remove('on'));
  if ($('#leafs')) { // в книге страница перелистывается вслед за чтением
    bkSel = `${P.s}-${P.a}`; const n = PGS.p.findIndex(p => p.some(l => l[0] === 'w' && l[1].some(g => g[0] === P.s && g[1] === P.a && !g[2])));
    if (n >= 0 && n !== bk && Math.abs(n - bk) < 3) bkGo(n); repaintBook(); return;
  }
  const el = cur === P.s && P.s && (P.k ? tab === P.k : tab !== 't') && $(`.a[data-a="${P.a}"]`);
  if (!el) return;
  el.classList.add('on');
  const r = el.getBoundingClientRect();
  if (scroll && (r.top < 80 || r.bottom > innerHeight - 110)) el.scrollIntoView({ block: r.height > innerHeight * .6 ? 'start' : 'center', behavior: 'smooth' });
}
function step(d) { if (!P.s) return false; for (let a = P.a + d; a >= (P.k ? 0 : -1) && a <= IDX[P.s - 1][2]; a += d) if (has(P.s, a, P.k)) { if (!P.k && mute(P.s, a)) return false; play(P.s, a, false, P.k); return true; } return false; }
function drawBar() {
  if (!P.s) return;
  bar.hidden = false; document.body.classList.add('pl');
  bar.innerHTML = `<div class="in"><div class="line"><i></i></div><button class="opt" id="rep">Повтор<b>${P.rep ? P.rep + ' ' + plural(P.rep, 'раз', 'раза', 'раз') : '∞'}</b></button>
    <div class="mid"><button class="ic" id="pv" aria-label="Предыдущий аят">${IC.prev}</button><button class="play" id="pp" aria-label="${au.paused ? 'Слушать' : 'Пауза'}">${au.paused ? IC.play : IC.pause}</button><button class="ic" id="nx" aria-label="Следующий аят">${IC.next}</button></div>
    <button class="opt" id="sp">Скорость<b>${String(P.speed).replace('.', ',')}</b></button></div>`;
  $('#pp').onclick = () => play(P.s, P.a, true, P.k);
  $('#pv').onclick = () => step(-1); $('#nx').onclick = () => step(1);
  $('#rep').onclick = () => { P.rep = P.left = REPS[(REPS.indexOf(P.rep) + 1) % REPS.length]; mem.set('rep', P.rep); drawBar(); };
  $('#sp').onclick = () => { P.speed = SPEEDS[(SPEEDS.indexOf(P.speed) + 1) % SPEEDS.length]; au.playbackRate = P.speed; mem.set('speed', P.speed); drawBar(); };
}
// Подсветка слова. Время слов у Айюба точное: набор Quran Word Timings.
// У своего голоса время считается: длина слова по его буквам (гласные, мадд, ташдид, гъунна, остановка в конце аята),
// а начало, конец и паузы берутся из самой записи. Веса подобраны по записям учительницы. Записи, размеченные по звуку вручную, лежат в quran/own.json.
let OWN = null; const ownOf = () => OWN = OWN || fetch('quran/own.json').then(r => r.json()).catch(() => { OWN = null; return {}; });
const WGT = [0.4, 0.32, 0.36, 0.52, 0.28, 2.5, 0.62];
function lens(line) {
  const W = line.split(' ').filter(w => /[ء-يٱ]/.test(w)), n = (w, r) => (w.match(r) || []).length;
  return W.map((w, i) => {
    const nx = (W[i + 1] || '').replace(/^ٱل(?=.ّ)|^ٱ/, '')[0] || '', tn = n(w, /[ًࣰٌࣱٍࣲ]/g), last = w.replace(/[ۖۗۚۛۜ]+$/, '');
    const L = n(w, /ٰ/g) + n(w, /َ[اى](?![ً-ۡ])/g) + n(w, /ُو(?![ً-ۡ])/g) + n(w, /ِي(?![ً-ۡ])/g) + (w.includes('للَّه') ? 1 : 0);
    let N = n(w, /[نم][َُِ]?ّ|[نم]ّ/g); if (nx && (tn || /ن[ۡ]?$/.test(last)) && 'تثجدذزسشصضطظفقكبمنوي'.includes(nx)) N++; if (nx && /م[ۡ]?$/.test(last) && 'بم'.includes(nx)) N++;
    return [n(w, /[َُِ]/g) + tn, L, n(w, /ۡ/g) + tn, n(w, /ّ/g), N, n(w, /ٓ/g), W[i + 1] ? 0 : 1].reduce((t, x, j) => t + x * WGT[j], .05);
  });
}
const WT = {}; let TM = null; // TM: [номер слова, секунда, …] для того, что звучит
const wtOf = s => WT[s] = WT[s] || fetch(`quran/w${s}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { delete WT[s]; return null; });
async function pauses(u) { // где в записи голос, а где тишина
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, buf = await (await fetch(u)).arrayBuffer();
  const d = await new Promise((ok, no) => { const p = new Off(1, 1, 44100).decodeAudioData(buf, ok, no); if (p) p.then(ok, no); }), x = d.getChannelData(0), n = d.sampleRate * .02 | 0, e = [];
  for (let i = 0; i + n <= x.length; i += n) { let t = 0; for (let j = 0; j < n; j += 2) t += x[i + j] * x[i + j]; e.push(Math.sqrt(t / n * 2)); }
  const top = [...e].sort((a, b) => a - b)[e.length * .9 | 0] || 0; if (top < .002) return null;
  const v = e.map(y => y > top * .09), a = v.indexOf(true), b = v.lastIndexOf(true), gaps = []; let q = 0;
  const z = e.map(y => y < top * .03); // пауза это настоящая тишина от 0,4 с, а не глухая буква вроде ح или ص
  for (let i = a; i <= b; i++) { if (z[i]) q++; else { if (q >= 20) gaps.push([(i - q) * .02, i * .02]); q = 0; } }
  return { a: a * .02, b: (b + 1) * .02, gaps, d: d.duration };
}
// В почерке короткое слово бывает слито со следующим («لَا» и глагол): складываем такие пары, сверяясь с шириной слов.
function join(L, W) {
  if (L.length === W.length) return L; if (L.length < W.length) return null;
  const a = L.reduce((t, x) => t + x, 0), b = W.reduce((t, x) => t + x, 0); let F = { 0: [0, []] };
  for (let j = 0; j < W.length; j++) { const G = {}; for (const i in F) for (const m of [1, 2]) { const e = +i + m; if (e > L.length) continue; const v = L.slice(+i, e).reduce((t, x) => t + x, 0), c = F[i][0] + (v / a - W[j] / b) ** 2; if (!G[e] || c < G[e][0]) G[e] = [c, [...F[i][1], v]]; } F = G; }
  return F[L.length] ? F[L.length][1] : null;
}
async function timing(s, a, k, u) {
  if (!qari(k)) { const q = S.audio[k], o = q && S.g !== 'm' && (await ownOf())[`${k}_${q[0]}`]; if (o) return o; }
  const W = wordsOf(s, a); if (!W || !W.length) return null;
  if (qari(k)) { const t = await wtOf(s), r = t && t[a - 1]; if (!r) return null; const o = []; for (let i = 0; i < r.length - 1; i += 2) o.push(r[i], r[i + 1] / 100); return o; }
  let len = join(lens(lineOf(s, a)), W.map(w => w[0])) || W.map(w => w[0]);
  const p = await pauses(u).catch(() => null); if (!p) return null;
  const sum = len.reduce((x, y) => x + y, 0), sil = p.gaps.reduce((x, g) => x + g[1] - g[0], 0), k1 = (p.b - p.a - sil) / sum, at = [0]; len.forEach((z, i) => { at[i + 1] = at[i] + z * k1; }); // время голоса до слова i
  // каждая пауза привязывается к ближайшей границе слов
  const A = [[0, 0, p.a, p.a]]; let gone = 0;
  for (const g of p.gaps) { const v = g[0] - p.a - gone; gone += g[1] - g[0]; let best = -1; for (let i = A[A.length - 1][0] + 1; i < W.length; i++) if (best < 0 || Math.abs(at[i] - v) < Math.abs(at[best] - v)) best = i; if (best > 0 && Math.abs(at[best] - v) < Math.max(.6, (at[best] - at[best - 1]) * .7)) A.push([best, v, g[0], g[1]]); }
  A.push([W.length, 0, p.b, p.b]); const o = [];
  for (let q = 0; q + 1 < A.length; q++) { const [i0, , , t0] = A[q], [i1, , t1] = A[q + 1]; for (let i = i0; i < i1; i++) o.push(i, t0 + (at[i] - at[i0]) / (at[i1] - at[i0]) * (t1 - t0)); }
  return o;
}
function lightOff() { if (now.i < 0) return; now.i = -1; relight(); }
function relight() {
  if ($('#leafs')) { const n = document.querySelector(`#leafs .pa[data-p="${bk}"] .page canvas`); if (n) drawPage(n); return; }
  document.querySelectorAll('.a canvas[data-v]').forEach(c => { if (c.width && (c.lit || +c.dataset.v === now.a && now.i >= 0)) draw(c); });
}
let loop = 0;
function follow() {
  cancelAnimationFrame(loop); if (au.paused || !TM || !P.s || P.k) return;
  const T = TM, t = au.currentTime + .04; let i = -1; for (let j = 0; j < T.length && T[j + 1] <= t; j += 2) i = T[j];
  if (i !== now.i) {
    now.i = i; relight();
    const c = i >= 0 && $('.a.on canvas[data-v]'); // длинный аят прокручивается вслед за чтением
    if (c && c.L) { let q = 0, ln = 0; for (; ln < c.L.length; ln++) { q += c.L[ln].length; if (i < q) break; } if (ln !== c.ln) { c.ln = ln; const y = c.getBoundingClientRect().top + c.em * (1.25 + ln * 1.85); if (y > innerHeight - 150 || y < 90) scrollBy({ top: y - innerHeight * .4, behavior: 'smooth' }); } }
  }
  loop = requestAnimationFrame(follow);
}
async function tune(s, a, k, u, my) { TM = null; lightOff(); now.s = s; now.a = a; try { const t = await timing(s, a, k, u); if (my === turn) { TM = t; follow(); } } catch {} }
au.addEventListener('playing', () => follow()); au.addEventListener('pause', () => cancelAnimationFrame(loop)); au.addEventListener('seeked', () => follow());
au.onplay = au.onpause = drawBar;
au.ontimeupdate = () => { const i = $('#bar .line i'); if (i && au.duration && !au.src.endsWith('silent.mp3')) i.style.width = au.currentTime / au.duration * 100 + '%'; };
au.onended = () => {
  if (au.src.endsWith('silent.mp3') || !P.s) return;
  if (P.k) return drawBar(); // пояснение само дальше не идёт
  if (P.rep === 0 || --P.left > 0) { au.currentTime = 0; au.play().catch(noPlay); return; }
  if (!step(1)) { reveal(true); drawBar(); }
};

/* ---------- подготовка звука ---------- */
let worker;
function encode(pcm) {
  return new Promise((ok, no) => {
    worker = worker || new Worker('enc.js');
    worker.onmessage = e => ok(e.data);
    worker.onerror = () => { worker = null; no(Error('Не получилось обработать звук. Обновите страницу и попробуйте ещё раз.')); };
    worker.postMessage(pcm, [pcm.buffer]);
  });
}
// Любой звук превращается в MP3: громкость выравнивается, пустота по краям убирается с запасом.
async function prepare(file) {
  if (file.size > 60e6) throw Error('Файл слишком большой для одного аята.');
  const buf = await file.arrayBuffer(), h = new Uint8Array(buf, 0, Math.min(3, buf.byteLength));
  const mp3 = h[0] === 73 && h[1] === 68 && h[2] === 51 || h[0] === 255 && (h[1] & 0xE6) === 0xE2;
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let d;
  try { d = await new Promise((ok, no) => { const p = new Off(1, 1, 44100).decodeAudioData(buf.slice(0), ok, no); if (p) p.then(ok, no); }); }
  catch {
    if (mp3) return { blob: new Blob([buf], { type: 'audio/mpeg' }), d: 0 };
    throw Error('Телефон не смог открыть этот файл. Пришлите его как MP3 или M4A.');
  }
  if (mp3 && file.size / d.duration < 9000) return { blob: new Blob([buf], { type: 'audio/mpeg' }), d: d.duration };
  const n = d.length, x = new Float32Array(n), C = d.numberOfChannels;
  for (let c = 0; c < C; c++) { const y = d.getChannelData(c); for (let i = 0; i < n; i++) x[i] += y[i] / C; }
  let pk = 0; for (let i = 0; i < n; i++) { const v = Math.abs(x[i]); if (v > pk) pk = v; }
  if (pk < .003) throw Error('В записи тишина. Проверьте файл или микрофон.');
  const lim = pk * .02, pad = 44100 * .35;
  let a = 0, b = n - 1; while (Math.abs(x[a]) < lim) a++; while (Math.abs(x[b]) < lim) b--;
  a = Math.max(0, a - pad | 0); b = Math.min(n, b + pad | 0);
  const g = Math.min(4, .9 / pk), y = x.slice(a, b); for (let i = 0; i < y.length; i++) y[i] *= g;
  const dur = y.length / 44100;
  return { blob: await encode(y), d: dur };
}
async function put(s, list) {
  const n = await BACK.put(list);
  if (P.s === s && list.some(x => x.k === `${s}-${P.a}${P.k}`)) stop();
  S.audio = n;
}
async function save(s, a, r, kd = '') { await put(s, [await BACK.stage(`${s}-${a}${kd}`, r)]); }

/* ---------- окна учителя ---------- */
let rec = null, tmpUrl = '', busy = false;
function openSheet(h) { au.pause(); sheet.innerHTML = `<div role="dialog" aria-modal="true">${h}</div>`; sheet.hidden = false; document.body.style.overflow = 'hidden'; const c = $('#x'); if (c) { c.onclick = closeSheet; } }
function closeSheet() {
  if (busy) return toast('Подождите, звук ещё сохраняется.');
  if (rec) { rec.cancel(); rec = null; }
  if (tmpUrl) { URL.revokeObjectURL(tmpUrl); tmpUrl = ''; }
  sheet.hidden = true; sheet.innerHTML = ''; document.body.style.overflow = '';
}
sheet.onclick = e => {  if (e.target === sheet && !$('#nt') && !rec && !tmpUrl && !busy) closeSheet(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
const headHtml = t => `<div class="hd"><h2>${t}</h2><button class="ic" id="x" aria-label="Закрыть">${IC.close}</button></div>`;
const ACC = 'audio/*,video/mp4,.mp3,.m4a,.ogg,.oga,.opus,.wav,.aac';

function write(s, a, kd) {
  const N = NOTES[s][kd], dr = N[a] ? '' : draft(kd, s, a);
  openSheet(`${headHtml(`${TABS[kd]}: ${a ? 'аят ' + a : 'о суре'}`)}${a ? `<div class="t ar" lang="ar">${ayah(s, a)}</div>` : ''}${dr ? '<p class="hint">Это черновик. Сверьте с книгой, поправьте и сохраните.</p>' : ''}<form><textarea id="nt" name="nt" rows="9" maxlength="20000" aria-label="Текст пояснения" placeholder="Напишите текст">${esc(N[a] || dr)}</textarea><p class="err" role="alert"></p><div class="stack"><button class="btn">Сохранить</button></div></form>`);
  paint(sheet);
  submit($('#sheet form'), async f => {
    busy = true;
    try { const r = await BACK.note(s, kd, a, f.nt.value.trim()); S.notes = r.notes; S.kinds = r.kinds; } finally { busy = false; }
    closeSheet(); await notes(s); refresh(s); toast('Сохранено. У учеников через 1–2 минуты');
  });
}
let mic0 = false; const ANDR = /Android/i.test(navigator.userAgent);
function one(s, a, kd = '') {
  const k = `${s}-${a}${kd}`, has = (x, y) => !!S.audio[`${x}-${y}${kd}`];
  openSheet(`${headHtml(`${S.voice === 'm' ? 'Мужской голос. ' : ''}${kd === 'e' ? `Элифбе, ${a % 100 ? 'слово' : 'страница'} ${a % 100 || a / 100}` : FOLD[kd] ? esc(NOTES[0][kd][a].h) : !a && !kd && s === 1 ? 'Аузу, один раз для всех сур' : `${kd ? TABS[kd] : IDX[s - 1][0]}, ${a ? 'аят ' + a : kd ? 'о суре' : 'Бисмиллях'}`}`)}${kd === 'e' ? (a % 100 ? elCrop(a) : '<p class="hint">Читайте по порядку, справа налево и сверху вниз. После каждого слова сделайте паузу: приложение само разделит запись, и каждое слово можно будет нажать.</p>') : (a || !kd) && !FOLD[kd] ? `<div class="t ar" lang="ar">${ayah(s, !a && s === 1 ? -1 : a)}</div>` : ''}<div id="w"></div><input type="file" id="file" accept="${ACC}" hidden>`);
  paint(sheet);
  const w = $('#w');
  const start = msg => {
    w.innerHTML = `${msg ? `<p class="err">${esc(msg)}</p>` : ''}${has(s, a) ? `<audio controls id="old"></audio>` : ''}<div class="stack"><button class="btn" id="pick">${has(s, a) ? 'Заменить файлом' : 'Выбрать файл'}</button><button class="btn line" id="mic">Записать голос сейчас</button>${mic0 && ANDR ? '<button class="btn line" id="dic">Записать диктофоном телефона</button><input type="file" id="dcf" accept="audio/*" capture hidden>' : ''}${has(s, a) ? '<button class="btn lineRed" id="del">Удалить звук</button>' : ''}</div>`;
    const o = $('#old'); if (o) BACK.url(k).then(u => { o.src = u; }, () => {});
    $('#pick').onclick = () => $('#file').click();
    $('#mic').onclick = record;
    if ($('#dic')) { $('#dic').onclick = () => $('#dcf').click(); $('#dcf').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) use(f); }; }
    const d = $('#del'); if (d) d.onclick = async () => {
      if (!d.dataset.sure) { d.dataset.sure = 1; d.textContent = 'Точно удалить? Нажмите ещё раз'; d.className = 'btn red'; return; }
      d.disabled = true;
      try { await api('delete', {}, `&k=${k}`); if (P.s === s && P.a === a && P.k === kd) stop(); delete S.audio[k]; closeSheet(); refresh(s, a); toast('Звук удалён'); } catch (x) { start(x.message); }
    };
  };
  const use = async file => {
    w.innerHTML = '<p class="hint">Готовлю звук…</p>';
    let r; try { r = await prepare(file); } catch (x) { return w.isConnected && start(x.message); }
    if (!w.isConnected) return;
    if (tmpUrl) URL.revokeObjectURL(tmpUrl);
    tmpUrl = URL.createObjectURL(r.blob);
    w.innerHTML = `<p class="hint">Послушайте перед сохранением</p><audio controls src="${tmpUrl}"></audio><p class="err" role="alert"></p><div class="stack"><button class="btn" id="ok">Сохранить</button><button class="btn line" id="no">Другой звук</button></div>`;
    $('#no').onclick = () => { URL.revokeObjectURL(tmpUrl); tmpUrl = ''; start(); };
    $('#ok').onclick = async () => {
      const b = $('#ok'); b.disabled = $('#no').disabled = true; b.textContent = 'Сохраняю…'; busy = true;
      try { await save(s, a, r, kd); } catch (x) { busy = false; b.disabled = $('#no').disabled = false; b.textContent = 'Сохранить'; w.querySelector('.err').textContent = x.message; return; }
      busy = false; closeSheet(); refresh(s, a);
      if (kd) return toast('Сохранено. У учеников через 1–2 минуты');
      let nx = a + 1; while (nx <= text[s].length && has(s, nx)) nx++;
      if (nx <= text[s].length) { toast(`Сохранено. Дальше аят ${nx}`); one(s, nx); } else toast('Сохранено. У учеников через 1–2 минуты');
    };
  };
  const record = async () => {
    if (!navigator.mediaDevices || !window.MediaRecorder) return start(isSecureContext ? 'Этот браузер не умеет записывать. Выберите готовый файл.' : 'Запись работает только по адресу с https. Включите SSL на хостинге.');
    let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); } catch (e) {
      mic0 = true;
      return start(e && e.name === 'NotFoundError' ? 'Микрофон не найден. Выберите готовый файл.' : (window.DEMO ? 'Если появился вопрос о микрофоне, нажмите «Разрешить» и попробуйте ещё раз.' : 'Микрофон закрыт. Разрешите его для этого сайта: значок слева от адреса, потом «Микрофон».') + (ANDR ? ' Или запишите диктофоном телефона.' : ' Или запишите в приложении «Диктофон», сохраните в «Файлы» и выберите файл.'));
    }
    if (!w.isConnected) return st.getTracks().forEach(t => t.stop());
    const m = new MediaRecorder(st), parts = [], t0 = Date.now(); let drop = false;
    w.innerHTML = '<p class="rec" id="tm">0:00</p><div class="stack"><button class="btn red" id="end">Закончить запись</button></div>';
    const iv = setInterval(() => { const e = $('#tm'); if (e) e.textContent = time((Date.now() - t0) / 1000); }, 250);
    m.ondataavailable = e => e.data.size && parts.push(e.data);
    m.onstop = () => { clearInterval(iv); st.getTracks().forEach(t => t.stop()); rec = null; if (!drop) use(new Blob(parts, { type: m.mimeType })); };
    rec = { cancel() { drop = true; m.stop(); } };
    $('#end').onclick = () => m.state !== 'inactive' && m.stop();
    m.start();
  };
  $('#file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) use(f); };
  start();
}
function refresh(s, a) { if (!s) return $('.elp') ? elPage(EL.p, true) : $('.les') && drawFolder(); if (cur === s && $('#list')) { const y = scrollY; drawList(); scrollTo(0, y); } }

// Несколько файлов сразу. Номер аята берётся из имени (5.mp3, 002005.mp3), иначе по порядку на пустые места.
function many(s) {
  openSheet(`${headHtml(`${IDX[s - 1][0]}: ${S.voice === 'm' ? 'мужской' : 'женский'} голос`)}<p class="hint">Выберите один или несколько файлов. Если назвать их номером аята (1, 2, 3), они сами встанут на место.</p><div id="w"><div class="stack"><button class="btn" id="pick">Выбрать файлы</button></div></div><input type="file" id="file" accept="${ACC}" multiple hidden>`);
  const w = $('#w'), max = text[s].length, lo = s === 9 ? 1 : 0, zero = s === 1 ? 'Аузу' : 'Бисмиллях', has = (x, y) => !!S.audio[`${x}-${y}`];
  $('#pick').onclick = () => $('#file').click();
  $('#file').onchange = e => {
    const fs = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true })); if (!fs.length) return;
    const used = new Set, at = fs.map(f => {
      const b = f.name.replace(/\.\w+$/, '').trim(); let a = -1, m;
      if (m = b.match(/^(\d{3})(\d{3})$/)) a = +m[1] === s ? +m[2] : -2; // чужая сура не ставится сама
      else if (m = b.match(/^(?:аят|ayah|ayat)?[ _-]*(\d{1,3})$/i)) a = +m[1];
      if (a >= 0 && (a < lo || a > max || used.has(a))) a = -2;
      if (a >= 0) used.add(a);
      return a;
    });
    let nx = 1; at.forEach((a, i) => { if (a !== -1) return; while (nx <= max && (used.has(nx) || has(s, nx))) nx++; at[i] = nx <= max ? nx : -2; used.add(nx); });
    const opts = v => `<option value="-2">Не ставить</option>` + Array.from({ length: max - lo + 1 }, (_, i) => i + lo).map(a => `<option value="${a}" ${a === v ? 'selected' : ''}>${a ? 'Аят ' + a : zero}${has(s, a) ? ' (заменить)' : ''}</option>`).join('');
    w.innerHTML = `<div class="files">${fs.map((f, i) => `<div><span>${esc(f.name)}</span><select aria-label="Аят для ${esc(f.name)}">${opts(at[i])}</select></div>`).join('')}</div><p class="err" role="alert"></p><div class="stack"><button class="btn" id="go">Поставить на сайт</button></div>`;
    $('#go').onclick = async () => {
      const rows = [...w.querySelectorAll('.files>div')], er = w.querySelector('.err'), jobs = rows.map((r, i) => ({ r, f: fs[i], a: r.querySelector('select') ? +r.querySelector('select').value : -2 })).filter(j => j.a >= 0);
      if (!jobs.length) return er.textContent = 'Выберите аят хотя бы для одного файла.';
      if (new Set(jobs.map(j => j.a)).size < jobs.length) return er.textContent = 'Один аят выбран дважды. Поправьте номера.';
      er.textContent = ''; const b = $('#go'); b.disabled = true; busy = true; let bad = 0, n = 0;
      w.querySelectorAll('select').forEach(x => x.disabled = true);
      const done = [];
      for (const j of jobs) {
        b.textContent = `Загружаю ${++n} из ${jobs.length}…`;
        try { j.x = await BACK.stage(`${s}-${j.a}`, await prepare(j.f)); done.push(j); }
        catch (x) { bad++; j.r.children[0].innerHTML = `${esc(j.f.name)}<br><span class="err">${esc(x.message)}</span>`; }
      }
      if (done.length) {
        b.textContent = 'Сохраняю…';
        try { await put(s, done.map(j => j.x)); done.forEach(j => { j.r.children[1].outerHTML = `<span class="ok">${j.a ? 'Аят ' + j.a : zero}: готово</span>`; }); }
        catch (x) { busy = false; w.querySelectorAll('select').forEach(y => y.disabled = false); b.disabled = false; b.textContent = 'Попробовать ещё раз'; er.textContent = x.message; return; }
      }
      busy = false; refresh(s);
      if (!bad) { closeSheet(); toast('Готово. У учеников через 1–2 минуты'); }
      else { w.querySelectorAll('select').forEach(x => x.disabled = false); b.disabled = false; b.textContent = 'Попробовать ещё раз'; er.textContent = `Не поставлено файлов: ${bad}. Остальные сохранены.`; }
    };
  };
}

function settings() {
  openSheet(`${headHtml('Настройки')}<form><label for="t1">Название сайта</label><input id="t1" name="title" maxlength="60" value="${esc(S.title)}" required>
    <label for="t2">Для женщин<small>Поменяете код, и ученицам нужно войти заново.</small></label><input id="t2" name="code" maxlength="40" autocomplete="off" autocapitalize="none" value="${esc(S.code)}" required>
    <label for="t5">Для мужчин<small>Если пусто, мужчины не входят.</small></label><input id="t5" name="codeM" maxlength="40" autocomplete="off" autocapitalize="none" value="${esc(S.codeM || '')}">
    <label for="t4">Подпись к своему тафсиру<small>Это увидят ученики.</small></label><input id="t4" name="src" maxlength="200" autocomplete="off" value="${esc(S.src || '')}">
    ${[['w', 'женщин'], ['m', 'мужчин']].map(([g, n]) => { const t = leyla((NOTES[0] && NOTES[0].o[0] || {})[g]) || {}; return `<label for="n${g}">Учитель для ${n}<small>Имя, WhatsApp с кодом страны и ссылка на бота для этой группы.</small></label><input id="n${g}" name="n${g}" maxlength="60" autocomplete="off" placeholder="Имя" value="${esc(t.n || '')}"><input name="t${g}" type="tel" maxlength="20" autocomplete="off" aria-label="WhatsApp" placeholder="+7…" value="${esc(t.tel || '')}"><input name="b${g}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="Ссылка на бота" placeholder="Ссылка на бота" value="${t.bot ? `${BOT}?start=${esc(t.bot)}` : ''}">`; }).join('')}
    <label for="t3">Новый пин-код для этого телефона<small>Оставьте пустым, если менять не нужно.</small></label><input id="t3" name="pin" inputmode="numeric" maxlength="12" autocomplete="off">
    <p class="err" role="alert"></p><div class="stack"><button class="btn">Сохранить</button><button type="button" class="btn line" id="lgb">Языки приложения</button><button type="button" class="btn line" id="lo">Выйти</button></div></form>`);
  submit($('#sheet form'), async f => {
    const T = {}; for (const g of ['w', 'm']) { const n = f['n' + g].value.trim(), tel = f['t' + g].value.trim(), q = tel.replace(/\D/g, ''); if (tel && (q.length < 10 || q.length > 15)) throw Error('Проверьте номер WhatsApp: нужен полный, с кодом страны.'); const bl = f['b' + g].value.trim(), bk = (/duroos_alquran_bot\?start=([a-z]_\w+)/.exec(bl) || [])[1] || '';
      if (bl && !bk) throw Error('Ссылку на бота скопируйте целиком: в боте «Учитель», «Ссылки для учеников».');
      if (bk && bk[0] === 't') throw Error('Это ссылка для учителя, её нельзя давать ученикам. Возьмите в боте «Ссылки для учеников».');
      if (bk && bk[0] !== g) throw Error(g === 'w' ? 'Для женщин вставлена ссылка братьев.' : 'Для мужчин вставлена ссылка сестёр.');
      if (n || tel || bk) T[g] = { n, tel, ...(bk ? { bot: bk } : {}) }; }
    S = await api('settings', { title: f.title.value, code: f.code.value.trim(), pin: f.pin.value.trim(), src: f.src.value.trim(), codeM: f.codeM.value.trim() });
    await notes(0); if (JSON.stringify(T) !== JSON.stringify(NOTES[0].o[0] || {})) { const r = await BACK.note(0, 'o', 0, T.w || T.m ? T : ''); S.notes = r.notes; S.kinds = r.kinds; }
    closeSheet(); home(); toast('Сохранено'); });
  $('#lgb').onclick = () => { closeSheet(); location.hash = 'lang-c'; };
  $('#lo').onclick = () => { closeSheet(); logout(); };
}

/* ---------- запуск ---------- */
/* ---------- Элифбе: книга учителей ---------- */
// Страницы в папке elifbe, разметка слов в book.json: [название, ширина/высота, [[x, y, ширина, высота в %]]]. Звук: страница p*100, слово p*100+n.
const EL = { B: null, p: 0, seg: null, u: '', on: false, rec: false, t: 0 }, ea = new Audio();
const EGR = [[1, 'Буквы и огласовки'], [7, 'Соединение букв'], [12, 'Сукун и шедде'], [16, 'Долгие гласные'], [19, 'Тенвин'], [22, 'Правила чтения'], [28, 'Намаз и дуа'], [33, 'Суры'], [40, '32 фарза']];
const elLoad = async () => EL.B = EL.B || await (await fetch('elifbe/book.json')).json();
function elStop() { EL.t++; ea.pause(); document.querySelectorAll('.elc.on').forEach(x => x.classList.remove('on')); const b = $('#elpl'); if (b) b.textContent = b.dataset.t; }
addEventListener('hashchange', elStop);
const elKey = a => `0-${a}e`, elHas = a => !!(S.audio || {})[elKey(a)];
function elCrop(a) { const p = a / 100 | 0, [, r, C] = EL.B[p - 1], [x, y, w, h] = C[a % 100 - 1], W = Math.min(260, 110 * (w * r) / h); return `<div class="eli" style="width:${W}px;height:${W * h / (w * r)}px"><img src="elifbe/${p}.svg" alt="" style="width:${W / w * 100}px;left:${-W * x / w}px;top:${-W / w * y / r}px"></div>`; }
async function elBook() {
  stop(); page1('Элифбе', '<p class="wait">Открываю…</p>'); try { await elLoad(); } catch { return $('.wait').textContent = 'Не открылось. Проверьте интернет.'; } if (location.hash !== '#e') return;
  const last = +mem.get('elp', 0) || 0;
  $('.xp').innerHTML = `<a class="elb" href="#e-${last || 1}"><img src="elifbe/1.svg" alt=""><span><b>Учусь читать Коран</b><small>Для начинающих. 40 страниц</small><em>${last > 1 ? `Продолжить: страница ${last}` : 'Начать'}</em></span></a>${EGR.map(([n, t], i) => `<section class="ell"><h2>${t}</h2>${EL.B.slice(n - 1, (EGR[i + 1] || [41])[0] - 1).map((x, k) => `<a href="#e-${n + k}"><i>${n + k}</i><span>${esc(x[0])}</span>${elHas((n + k) * 100) ? '<em>голос</em>' : ''}</a>`).join('')}</section>`).join('')}`;
}
// Делит запись страницы на слова: берёт самые длинные паузы, их на одну меньше, чем слов.
async function elSeg(u, n) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, buf = await (await fetch(u)).arrayBuffer();
  const d = await new Promise((ok, no) => { const p = new Off(1, 1, 44100).decodeAudioData(buf, ok, no); if (p) p.then(ok, no); }), x = d.getChannelData(0), f = d.sampleRate * .01 | 0, e = [];
  for (let i = 0; i + f <= x.length; i += f) { let t = 0; for (let j = 0; j < f; j += 2) t += x[i + j] * x[i + j]; e.push(Math.sqrt(t / f * 2)); }
  const top = [...e].sort((a, b) => a - b)[e.length * .9 | 0] || 0; if (top < .002) return null;
  const v = e.map(y => y > top * .08), a = v.indexOf(true), b = v.lastIndexOf(true), G = []; let q = 0;
  for (let i = a; i <= b; i++) { if (!v[i]) q++; else { if (q >= 12) G.push([i - q, i]); q = 0; } }
  G.sort((m, k) => (k[1] - k[0]) - (m[1] - m[0])); if (G.length < n - 1) return null;
  const len = g => g ? g[1] - g[0] : 0, sure = n < 2 || len(G[n - 2]) >= 1.2 * len(G[n - 1]), C = G.slice(0, n - 1).sort((m, k) => m[0] - k[0]), o = []; let s = a;
  for (const g of C) { o.push([Math.max(0, s * .01 - .06), g[0] * .01 + .1]); s = g[1]; } o.push([Math.max(0, s * .01 - .06), (b + 1) * .01 + .15]); o.sure = sure; return o;
}
const elLit = i => document.querySelectorAll('.elc').forEach((x, k) => x.classList.toggle('on', k === i));
// Страница 28: эзан звучит готовой мужской записью. Начало и конец каждой из 12 строк в секундах.
let AZU = '';
const AZP = 28, AZT = [[0.3, 4.6], [11.8, 31.9], [42.3, 57.3], [66.3, 83], [92.2, 110], [119.3, 137], [145.9, 168], [174.7, 195], [203.3, 224.5], [231, 249], [255.7, 271], [274.6, 294]];
async function elPage(p, keep) {
  p = Math.max(1, Math.min(40, p)); stop(); elStop(); try { await elLoad(); } catch { page1('Элифбе', '<p class="wait">Не открылось. Проверьте интернет.</p>'); return; } if (location.hash !== '#e-' + p) return;
  const [t, r, C, X] = EL.B[p - 1], ed = editor(), y = scrollY, pa = p * 100; EL.p = p; EL.seg = null; EL.u = ''; if (!keep) EL.rec = false; mem.set('elp', p);
  const az = p === AZP && !elHas(pa); if (az) { let k = 0; EL.u = AZU || new URL('sound/azan.mp3', location.href).href; EL.seg = C.map(c => c[0] > 50 && AZT[k] ? AZT[k++] : [-1, -1]); }
  const any = elHas(pa) || az || C.some((_, i) => elHas(pa + i + 1));
  page1(t, `<div class="elp"><div class="elg" style="aspect-ratio:${r}"><img src="elifbe/${p}.svg" alt="Элифбе, страница ${p}: ${esc(t)}">${C.map(([x, q, w, h], i) => `<button class="elc${ed && elHas(pa + i + 1) ? ' has' : ''}" data-i="${i}" style="left:${x}%;top:${q}%;width:${w}%;height:${h}%" aria-label="Слово ${i + 1}"></button>`).join('')}</div></div>
    ${(X || []).map(([h, x]) => `<details class="elx"><summary>${esc(h)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></summary>${x.split('\n').map((l, i, A) => `<p${A.length > 1 && i === A.length - 1 ? ' class="s"' : ''}>${esc(l)}</p>`).join('')}</details>`).join('')}${elHas(pa) || az ? `<button class="btn" id="elpl" data-t="${az ? 'Слушать эзан' : 'Слушать страницу'}">${az ? 'Слушать эзан' : 'Слушать страницу'}</button>` : ''}${ed && C.length ? `<div class="elr"><button class="btn ${elHas(pa) ? 'line' : ''}" id="elw">${elHas(pa) ? 'Записать страницу заново' : 'Озвучить страницу'}</button><button class="btn line" id="elo" aria-pressed="${EL.rec}">${EL.rec ? 'Нажмите слово, чтобы записать' : 'Озвучить одно слово'}</button><p class="hint" id="els"></p></div>` : ''}
    <div class="eln"><a class="btn line" ${p > 1 ? `href="#e-${p - 1}"` : 'aria-disabled="true"'}>‹ Назад</a><a href="#e" class="elm">${p} из 40</a><a class="btn line" ${p < 40 ? `href="#e-${p + 1}"` : 'aria-disabled="true"'}>Дальше ›</a></div>`);
  $('.sura').classList.add('elv'); $('#back').onclick = () => { location.hash = 'e'; }; if (keep) scrollTo(0, y);
  const run = async (u, a, b, lit) => {
    elStop(); const my = EL.t; if (ea.src !== u) ea.src = u; if (lit !== undefined) elLit(lit);
    const go = () => { if (my !== EL.t) return; if (ea.ended || b && ea.currentTime >= b) return elStop(); if (lit === undefined && EL.seg) { const k = EL.seg.findIndex(s => ea.currentTime >= s[0] && ea.currentTime < s[1]); elLit(k); } requestAnimationFrame(go); };
    try { if (ea.readyState < 1) await new Promise((ok, no) => { ea.onloadedmetadata = ok; ea.onerror = no; ea.load(); ea.play().catch(() => {}); }); ea.currentTime = a || 0; await ea.play(); go(); } catch (e) { if (my === EL.t && (!e || e.name !== 'AbortError')) { elStop(); toast('Звук не запустился. Нажмите ещё раз.'); } }
  };
  $('.elg').onclick = async e => {
    const b = e.target.closest('.elc'); if (!b) return; const i = +b.dataset.i, a = pa + i + 1;
    if (ed && EL.rec) { elStop(); return one(0, a, 'e'); }
    if (elHas(a)) { elLit(i); try { return run(await BACK.url(elKey(a)), 0, 0, i); } catch (x) { return toast(x.message); } }
    if (az && EL.seg[i][0] < 0) { elStop(); return toast(i < 25 ? 'Икамет скоро озвучим. Сейчас звучит эзан.' : 'Дуа скоро озвучим. Сейчас звучит эзан.'); }
    if (EL.seg && EL.u) return run(EL.u, EL.seg[i][0], EL.seg[i][1], i);
    elStop(); elLit(i); if (!any && !ed) { const my = EL.t; setTimeout(() => my === EL.t && elLit(-1), 900); }
  };
  if ($('#elpl')) $('#elpl').onclick = () => { if (!ea.paused) return elStop(); if (!EL.u) return toast('Голос загружается, секунду.'); run(EL.u); $('#elpl').textContent = 'Остановить'; };
  if ($('#elw')) $('#elw').onclick = () => { elStop(); one(0, pa, 'e'); };
  if ($('#elo')) $('#elo').onclick = e => { EL.rec = !EL.rec; e.target.setAttribute('aria-pressed', EL.rec); e.target.textContent = EL.rec ? 'Нажмите слово, чтобы записать' : 'Озвучить одно слово'; };
  let x0 = 0, y0 = 0; const g = $('.elg'); g.ontouchstart = e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }; g.ontouchend = e => { const d = e.changedTouches[0].clientX - x0, v = e.changedTouches[0].clientY - y0; if (Math.abs(d) > 70 && Math.abs(v) < 50 && e.changedTouches.length === 1 && (!window.visualViewport || visualViewport.scale < 1.05)) location.hash = 'e-' + Math.max(1, Math.min(40, p + (d < 0 ? 1 : -1))); };
  if (p < 40) new Image().src = `elifbe/${p + 1}.svg`;
  // Запись целиком в памяти: так перемотка к строке срабатывает на любом телефоне.
  if (az) try { AZU = AZU || URL.createObjectURL(new Blob([await (await fetch('sound/azan.mp3')).arrayBuffer()], { type: 'audio/mpeg' })); if (EL.p === p && ea.paused) EL.u = AZU; } catch {}
  if (elHas(pa)) try { const u = await BACK.url(elKey(pa)), my = p; if (EL.p !== my) return; EL.u = u; const s = await elSeg(u, C.length).catch(() => null); if (EL.p !== my || EL.u !== u) return; EL.seg = s; const h = $('#els'); if (h) h.textContent = !s ? `Паузы между словами слишком короткие: страница звучит целиком, по словам не разделилась.` : s.sure ? `Запись разделена на ${C.length} ${plural(C.length, 'слово', 'слова', 'слов')}. Нажмите любое и проверьте.` : 'Запись разделилась, но в некоторых местах паузы короткие. Проверьте, нажимая на слова.'; } catch {}
}

/* ---------- таблицы правил ---------- */
// Таблицы лежат в quran/drafts.json, раздел r. Ученики видят первую, её дала учительница, и те, что учитель проверил и открыл.
let RT = null;
async function rules(n) {
  stop(); const h0 = location.hash; if (!RT) page1('Таблицы правил', '<p class="wait">Открываю…</p>');
  try { if (!RT) RT = (await (await fetch('quran/drafts.json')).json()).r; await Promise.all([notes(0), lessHand()]); } catch { page1('Таблицы правил', '<p class="wait">Не открылось. Проверьте интернет.</p>'); return; } if (location.hash !== h0) return;
  const ed = editor(), N = NOTES[0].r || {}, idOf = x => Object.keys(N).find(k => N[k].h === x.h), isOn = (x, i) => !i || !!idOf(x), V = RT.map((x, i) => [x, i]).filter(([x, i]) => ed || isOn(x, i));
  const put1 = async (up, t, del) => { busy = true; try { const q = del ? await BACK.note(0, 'r', del, '') : await BACK.note(0, 'r', null, up); S.notes = q.notes; S.kinds = q.kinds; await notes(0); toast(t); } catch (e) { toast(e.message); } finally { busy = false; } rules(n); }, next = () => Math.max(0, ...Object.keys(N).map(Number)) + 1;
  if (!n) {
    const wait = V.filter(([x, i]) => !isOn(x, i));
    page1('Таблицы правил', `<div class="ell rls">${V.map(([x, i], k) => `${x.c !== (V[k - 1] || [{}])[0].c ? `<h3>${x.c}</h3>` : ''}<a href="#r-${k + 1}"><i>${k + 1}</i><span>${mix(x.h)}</span>${ed ? `<em class="${isOn(x, i) ? '' : 'w'}">${isOn(x, i) ? 'открыта' : 'проверить'}</em>` : ''}</a>`).join('')}</div>${ed && wait.length ? `<p class="hint">Ученики видят только открытые таблицы.</p><button class="btn line" id="rall">Открыть все: ${wait.length}</button>` : ''}`);
    if ($('#rall')) $('#rall').onclick = e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.className = 'btn red'; b.textContent = 'Я проверила все, открыть'; return; } b.disabled = true; let id = next(); const up = {}; wait.forEach(([x]) => { up[id++] = { h: x.h, x: x.x }; }); put1(up, 'Таблицы открыты ученикам'); };
    return;
  }
  const c = V[Math.min(n, V.length) - 1]; if (!c) { location.hash = 'r'; return; } const [x, i] = c, on = isOn(x, i);
  page1('Таблицы правил', `<div class="rl1">${less(x.x)}</div>${ed && i ? `<button class="btn ${on ? 'line' : ''}" id="rop">${on ? 'Скрыть от учеников' : 'Проверила, открыть ученикам'}</button>` : ''}<div class="eln"><a class="btn line" ${n > 1 ? `href="#r-${n - 1}"` : 'aria-disabled="true"'}>‹ Назад</a><a href="#r" class="elm">${n} из ${V.length}</a><a class="btn line" ${n < V.length ? `href="#r-${n + 1}"` : 'aria-disabled="true"'}>Дальше ›</a></div>`);
  $('.sura').classList.add('elv'); $('#back').onclick = () => { location.hash = 'r'; }; paint($('.rl1'));
  if ($('#rop')) $('#rop').onclick = e => { e.target.disabled = true; e.target.textContent = 'Сохраняю…'; put1({ [next()]: { h: x.h, x: x.x } }, on ? 'Таблица скрыта' : 'Таблица открыта ученикам', on && idOf(x)); };
}

/* ---------- азан и икамет ---------- */
// Порядок и число повторов по ханафитскому мазхабу. Запись: sound/azan.mp3, Энвер Думан, Турция (islamweb.net).
const AZ = [['اَللّٰهُ أَكْبَرُ', 'Аллаху акбар', 'Аллах велик', 4], ['أَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ', 'Ашхаду алля иляха илляллах', 'Свидетельствую, что нет божества, кроме Аллаха', 2], ['أَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللّٰهِ', 'Ашхаду анна Мухаммадар-расулюллах', 'Свидетельствую, что Мухаммад посланник Аллаха', 2], ['حَيَّ عَلَى الصَّلَاةِ', 'Хаййа ‘аляс-салях', 'Спешите на намаз', 2], ['حَيَّ عَلَى الْفَلَاحِ', 'Хаййа ‘аляль-фалях', 'Спешите к спасению', 2], ['اَللّٰهُ أَكْبَرُ', 'Аллаху акбар', 'Аллах велик', 2], ['لَا إِلٰهَ إِلَّا اللّٰهُ', 'Ля иляха илляллах', 'Нет божества, кроме Аллаха', 1]];
const AZF = ['اَلصَّلَاةُ خَيْرٌ مِنَ النَّوْمِ', 'Ас-саляту хайрум-минан-наум', 'Намаз лучше сна', 2], AZI = ['قَدْ قَامَتِ الصَّلَاةُ', 'Къад къаматис-салях', 'Намаз начинается', 2];
function azan() {
  stop(); const row = (x, c = '') => `<div class="azr ${c}"><p class="ar" lang="ar" dir="rtl">${x[0]}</p><p><b>${x[1]}</b></p><p>${x[2]}</p><i>${x[3]} ${plural(x[3], 'раз', 'раза', 'раз')}</i></div>`, ik = [...AZ.slice(0, 5), AZI, ...AZ.slice(5)];
  page1('Эзан и икамет', `<section class="azb"><h2>Эзан</h2><p>Призыв на намаз. Читает мужчина, медленно и громко.</p><audio controls preload="none" src="sound/azan.mp3"></audio><p class="hint">Читает Энвер Думан, Турция</p>${AZ.map(x => row(x)).join('')}<h3>Только в утреннем эзане</h3><p>После слов «Хаййа ‘аляль-фалях»:</p>${row(AZF, 'n')}</section><section class="azb"><h2>Икамет</h2><p>Читает мужчина перед самым фарзом, быстрее эзана.</p>${ik.map(x => row(x, x === AZI ? 'n' : '')).join('')}</section><section class="azb"><h2>Дуа после эзана</h2><p class="ar" lang="ar" dir="rtl">اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلاَةِ الْقَائِمَةِ، آتِ مُحَمَّداً الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامَاً مَحْمُوداً الَّذِي وَعَدْتَهُ</p><p>О Аллах, Господь этого совершенного призыва и совершаемого намаза, даруй Мухаммаду близость и достоинство и возведи его на место достохвальное, которое Ты обещал ему.</p><p class="hint">Бухари</p></section>`);
  $('.sura').classList.add('flow');
}

/* ---------- тасбих ---------- */
const ZK = [
  ['После намаза', [['سُبْحَانَ اللَّهِ', 'Субханаллах', 'Пречист Аллах', 33], ['الْحَمْدُ لِلَّهِ', 'Альхамдулиллях', 'Хвала Аллаху', 33], ['اللَّهُ أَكْبَرُ', 'Аллаху акбар', 'Аллах велик', 33]]],
  ['Истигфар', [['أَسْتَغْفِرُ اللَّهَ', 'Астагфируллах', 'Прошу прощения у Аллаха', 100]]],
  ['Салават', [['اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', 'Аллахумма салли аля Мухаммад', 'О Аллах, благослови Мухаммада', 100]]],
  ['Таухид', [['لَا إِلَهَ إِلَّا اللَّهُ', 'Ля иляха илляллах', 'Нет божества, кроме Аллаха', 100]]],
  ['Хвала', [['سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', 'Субханаллахи ва бихамдих', 'Пречист Аллах, и хвала Ему', 100]]]];
const dstr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`;
const jget = (k, d) => { try { return JSON.parse(mem.get(k, '')) || d; } catch { return d; } };
const page1 = (t, x) => { document.title = `${t} · ${S.title}`; app.innerHTML = `<div class="sura"><header class="top"><div class="in row"><button class="ic" id="back" aria-label="На главную">${IC.back}</button><div><h1>${t}</h1></div><span class="ic"></span></div></header><main class="xp">${x}</main></div>`; $('#back').onclick = () => { location.hash = ''; }; scrollTo(0, 0); };
function tasbih() {
  stop(); let z = +mem.get('zk', 0) || 0, M = +mem.get('zm', 33) === 100 ? 100 : 33, i = 0, n = 0; if (!ZK[z]) z = 0;
  page1('Тасбих', `<div class="zm" role="group" aria-label="Сколько раз"><button data-m="33">33</button><button data-m="100">100</button></div><div class="zks">${ZK.map((x, k) => `<button data-z="${k}">${x[0]}</button>`).join('')}</div><button class="tsb" id="tsb"><svg viewBox="0 0 320 320" aria-hidden="true"></svg><span><b class="ar" lang="ar"></b><strong></strong><small></small></span></button><p class="zt"><b></b><span></span></p><div class="zb"><button class="btn line" id="zu">Убрать один</button><button class="btn line" id="z0">Сначала</button></div><p class="zd"></p>`);
  const all = () => { const o = jget('zd', {}); return o.d === dstr() ? o.n : 0; }, R = 33;
  const show = () => {
    const [ar, tr, ru] = ZK[z][1][i], m = M, end = n >= m, lit = end ? R : n ? (n - 1) % R + 1 : 0; // на сотне круг проходит три раза
    document.querySelectorAll('.zm button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === M));
    $('#tsb svg').innerHTML = [...Array(R)].map((_, k) => { const a = (k + .5) / R * Math.PI * 2 - Math.PI / 2; return `<circle cx="${(160 + Math.cos(a) * 140).toFixed(1)}" cy="${(160 + Math.sin(a) * 140).toFixed(1)}" r="${k === lit - 1 ? 12.5 : 11}" class="${k < lit ? 'l' : ''}"/>`; }).join('');
    $('#tsb b').textContent = ar; $('#tsb strong').textContent = n; $('#tsb small').textContent = `из ${m}`; $('#tsb').classList.toggle('end', end);
    $('.zt b').textContent = end ? 'Да примет Аллах!' : tr; $('.zt span').textContent = end ? 'Нажмите, чтобы начать снова' : ru;
    document.querySelectorAll('.zks button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.z === z)); $('.zd').textContent = all() ? `Сегодня: ${all()}` : '';
  };
  const buzz = t => { try { navigator.vibrate && navigator.vibrate(t); } catch {} };
  $('#tsb').onclick = () => {
    const L = ZK[z][1]; if (n >= M) { i = 0; n = 0; return show(); }
    n++; mem.set('zd', JSON.stringify({ d: dstr(), n: all() + 1 })); buzz(12);
    if (n >= M) { buzz([40, 60, 40]); snd(soft); if (i + 1 < L.length) { i++; n = 0; } } show();
  };
  $('.zm').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { M = +b.dataset.m; i = n = 0; mem.set('zm', M); show(); } };
  $('.zks').onclick = e => { const b = e.target.closest('[data-z]'); if (b) { z = +b.dataset.z; i = n = 0; mem.set('zk', z); show(); } };
  $('#zu').onclick = () => { if (!n) return; n--; mem.set('zd', JSON.stringify({ d: dstr(), n: Math.max(0, all() - 1) })); show(); }; $('#z0').onclick = () => { i = n = 0; show(); };
  show();
}
/* ---------- мой Рамадан ---------- */
// Ожидаемое начало Рамадана 1448 года. Точный день зависит от луны, ученик может сдвинуть его у себя.
const RAM = '2027-02-08', RD = [['f', 'Пост'], ['n', 'Пять намазов'], ['t', 'Таравих'], ['k', 'Коран'], ['z', 'Дуа и зикр'], ['s', 'Садака']];
const lamp = (k, t) => `<svg viewBox="0 0 40 56" aria-hidden="true"><path d="M20 1v7" stroke="#a77c45" stroke-width="2.4"/><path d="M13 14c0-4 3-6 7-6s7 2 7 6z" fill="#8a5a1f"/><path d="M11 14h18l5 12-5 17H11L6 26z" fill="${k ? '#ffd98a' : '#efe0bb'}" fill-opacity="${k ? .35 + k * .65 : 1}" stroke="#8a5a1f" stroke-width="2"/><path d="M12 43h16l2 6H10z" fill="#8a5a1f"/><text x="20" y="33" text-anchor="middle" font-size="13" font-weight="700" fill="${k ? '#6b3b0c' : '#8a7757'}">${t}</text></svg>`;
// Дуа сухура и ифтара открываются сразу, без раздела и без кода. Если учитель поправил текст, берётся его.
const RDU = { s: ['Дуа на сухур', ['На сахур, намерение', 'На сахур, о прощении']], i: ['Дуа на ифтар', ['На ифтар', 'На ифтар, ещё', 'Тому, кто накормил ифтаром']] };
let DRD = null;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-rd]'); if (!b) return; const [t, H] = RDU[b.dataset.rd];
  try { if (!DRD) DRD = (await (await fetch('quran/drafts.json')).json()).d; await dtr(); } catch { return toast('Не открылось. Проверьте интернет.'); }
  const own = S.role && NOTES[0] && NOTES[0].d ? Object.values(NOTES[0].d) : [], L = H.map(h => own.find(x => x.h === h) || DRD.find(x => x.h === h)).filter(Boolean);
  openSheet(`${headHtml(t)}<div class="rds">${L.map(o => `<section><h3>${esc(o.h.replace('сахур', 'сухур'))}</h3><p class="ar dua" lang="ar">${esc(o.r)}</p>${trOf(o) ? `<p class="trn">${trHtml(trOf(o))}</p>` : ''}<p class="tx">${esc(o.x)}</p></section>`).join('')}</div><div class="stack"><button class="btn" onclick="closeSheet()">Закрыть</button></div>`);
});
const RAY = `<section class="ray"><p class="ar" lang="ar">يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُواْ كُتِبَ عَلَيۡكُمُ ٱلصِّيَامُ كَمَا كُتِبَ عَلَى ٱلَّذِينَ مِن قَبۡلِكُمۡ لَعَلَّكُمۡ تَتَّقُونَ</p><p>«О те, которые уверовали! Вам предписан пост, так же как он был предписан вашим предшественникам, — быть может, вы будете богобоязненны»</p><small>Сура Аль-Бакара, 183</small></section>`;
const RBAL = `<section class="ray rbl"><p class="ar" lang="ar">اللَّهُمَّ بَلِّغْنَا رَمَضَانَ</p><p class="trn">${trHtml('Алла̄hумма баллигъна̄ Рамада̄н')}</p><p>«О Аллах, дай нам достичь Рамадана»</p></section>`;
function ramadan() {
  stop(); const sh = Math.max(-1, Math.min(1, +mem.get('rsh', 0) || 0)), beg = new Date(RAM + 'T00:00'); beg.setDate(beg.getDate() + sh);
  const today = new Date(dstr() + 'T00:00'), dn = Math.round((today - beg) / 864e5) + 1, when = beg.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }), D = jget('ram', {});
  const move = `<div class="rmv"><button class="ic" id="r-" aria-label="На день раньше" ${sh < 0 ? 'disabled' : ''}>‹</button><span>Начало: <b>${when}</b></span><button class="ic" id="r+" aria-label="На день позже" ${sh > 0 ? 'disabled' : ''}>›</button></div>`;
  const wire = () => { const go = k => { mem.set('rsh', sh + k); ramadan(); }; $('#r-').onclick = () => go(-1); $('#r\\+').onclick = () => go(1); };
  if (dn < 1) {
    const left = 1 - dn;
    page1('Мой Рамадан', `<section class="rhero">${lamp(1, '')}<p>До Рамадана</p><strong>${left}</strong><p>${plural(left, 'день', 'дня', 'дней')}</p></section>${RAY}${move}<p class="rh">Точный день зависит от новой луны</p><div class="rdd"><button class="btn line" data-rd="s">Дуа на сухур</button><button class="btn line" data-rd="i">Дуа на ифтар</button></div>${RBAL}`);
    $('.sura').classList.add('flow');
    wire(); return;
  }
  const over = dn > 30; let sel = Math.min(dn, 30); const key = d => (D[d] = D[d] || {});
  page1('Мой Рамадан', `<section class="rhero s">${over ? '<p>Рамадан завершился</p><p>Пусть Аллах примет ваш пост, намазы и чтение Корана!</p>' : `<p>День</p><strong>${dn}</strong><p>из 30</p>`}</section>${RAY}<div class="rlm"></div><section class="rcard"></section><p class="rh" id="rown"></p><div class="rdd"><button class="btn line" data-rd="s">Дуа на сухур</button><button class="btn line" data-rd="i">Дуа на ифтар</button></div>${move}`);
  $('.sura').classList.add('flow'); wire();
  const draw1 = () => {
    const x = D[sel] || {}, owe = Object.values(D).filter(y => y.x).length, val = d => { const y = D[d] || {}; return RD.filter(([k]) => y[k] || k === 'f' && y.x).length / RD.length; };
    $('.rlm').innerHTML = [...Array(30)].map((_, k) => `<button data-d="${k + 1}" ${k + 1 > dn ? 'disabled' : ''} aria-pressed="${k + 1 === sel}" aria-label="День ${k + 1}">${lamp(val(k + 1), k + 1)}</button>`).join('');
    $('.rcard').innerHTML = `<h2>${sel === dn ? 'Сегодня' : `День ${sel}`}</h2>${RD.map(([k, t]) => k === 'f' && x.x ? '' : `<button class="rck" data-k="${k}" aria-pressed="${!!x[k]}"><i></i>${t}</button>`).join('')}<button class="rno" data-k="x" aria-pressed="${!!x.x}">${x.x ? 'День без поста, восполню потом. Вернуть' : 'Сегодня без поста'}</button>`;
    $('#rown').textContent = owe ? `Восполнить после Рамадана: ${owe} ${plural(owe, 'день', 'дня', 'дней')}` : '';
  };
  $('.rlm').onclick = e => { const b = e.target.closest('[data-d]'); if (b && !b.disabled) { sel = +b.dataset.d; draw1(); } };
  $('.rcard').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const y = key(sel), k = b.dataset.k; y[k] = y[k] ? 0 : 1; if (k === 'x' && y.x) y.f = 0; mem.set('ram', JSON.stringify(D)); if (RD.every(([q]) => y[q] || q === 'f' && y.x)) snd(soft); draw1(); };
  draw1();
}

function route() {
  if (!S.ready) return keyForm(true);
  if (!S.role && !/^#(tasbih|ramadan|azan)$/.test(location.hash)) return gate(); // тасбих и Рамадан открыты всем
  const bm = location.hash.match(/^#p-(\d+)$/); if (bm) return book(+bm[1]);
  const m = location.hash.match(/^#s-(\d+)$/);
  cur = 0;
  if (m && +m[1] >= 1 && +m[1] <= 114) return sura(+m[1]);
  const f = location.hash.match(/^#f-([jzdvfmb])$/); if (f) return folder(f[1]);
  if (location.hash === '#u' && editor()) return cabinet();
  const el = /^#e(?:-(\d+))?$/.exec(location.hash); if (el) return el[1] ? elPage(+el[1]) : elBook();
  const rl = /^#r(?:-(\d+))?$/.exec(location.hash); if (rl) return rules(rl[1] ? +rl[1] : 0);
  const lp = /^#lang-([ct])$/.exec(location.hash); if (lp && editor()) return langs(lp[1]);
  if (location.hash === '#azan') return azan();
  if (location.hash === '#tasbih') return tasbih();
  if (location.hash === '#ramadan') return ramadan();
  home(); scrollTo(0, 0);
}
addEventListener('hashchange', () => { if (!sheet.hidden) { if (busy) return; closeSheet(); } route(); });
// Новые аяты подтягиваются, когда ученик возвращается на страницу.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !S.role || !sheet.hidden) return;
  try { const n = await api('state'); if (JSON.stringify(n) === JSON.stringify(S) || !sheet.hidden) return; S = n; if (!S.role) route(); else if (cur) { await notes(cur); refresh(cur); } else if ($('.les')) { await notes(0); drawFolder(); } else if (location.hash !== '#u' && document.activeElement !== $('#find')) home(); } catch {}
});
// Телефон держит старую страницу в памяти: сверяем версию и обновляемся сами, но не посреди записи.
const VER = ((document.querySelector('script[src*="app.js"]') || {}).src || '').split('v=')[1]; let verAt = 0;
async function fresh0() {
  if (window.DEMO || !VER || Date.now() - verAt < 6e4) return; verAt = Date.now();
  try {
    const v = (/app\.js\?v=(\d+)/.exec(await (await fetch('index.html?t=' + Date.now(), { cache: 'no-store' })).text()) || [])[1];
    if (!v || +v <= +VER || busy || rec || !sheet.hidden || new URLSearchParams(location.search).get('u') === v || au && !au.paused) return;
    location.replace(location.pathname + '?u=' + v + location.hash);
  } catch {}
}
// Кнопки бота открывают сразу свой раздел: ?go=b-read, f-d, p (Коран книгой), wrt (написать учителю).
const GO = (/^(b-(read|ez|t|p)|f-[jzdvfmb]|r|e|e-\d{1,2}|p|p-\d{1,3}|wrt|tasbih|ramadan|azan)$/.exec(new URLSearchParams(location.search).get('go') || '') || [])[1];
if (GO) {
  history.replaceState(null, '', location.pathname + (GO === 'wrt' ? '' : '#' + (GO === 'p' ? 'p-' + (+mem.get('page', 0) || 0) : GO)));
  if (GO === 'wrt') { const w = () => { const b = $('#wrt'); if (b && NOTES[0]) b.click(); else setTimeout(w, 300); }; w(); }
}
fresh0(); document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh0(); });
(async () => {
  const z = mem.get('size'); if (z) document.documentElement.style.setProperty('--ar', z + 'px');
  try { const [i, s] = await Promise.all([fetch('quran/index.json').then(r => r.json()), api('state')]); IDX = i; S = s; LNG.start(S); route(); }
  catch (x) { app.innerHTML = '<p class="wait"></p>'; $('.wait').textContent = 'Сайт не открылся: ' + x.message; }
})();
