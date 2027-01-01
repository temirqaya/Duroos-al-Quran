'use strict';
// Хранилище на GitHub. Звук лежит в папке data/audio зашифрованным.
// Ключей три: C общий (тексты), W женский голос, M мужской голос.
// Код учениц открывает C и W, код учеников-мужчин открывает C и M, поэтому женский голос мужчинам недоступен.
// Записывать может только тот, у кого есть ключ GitHub.
// Ключ GitHub никогда не попадает в репозиторий: он хранится на телефоне учителя под его пин-кодом.
window.BACK = (() => {
  const owner = location.hostname.split('.')[0], repo = location.pathname.split('/')[1] || location.hostname;
  const API = `https://api.github.com/repos/${owner}/${repo}`, ITER = 600000;
  const LS = 'koran.' + repo + '.';
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(LS + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(LS + k) : localStorage.setItem(LS + k, JSON.stringify(v)); } catch { throw Error('Браузер не даёт сохранить вход. Откройте сайт не в режиме инкогнито.'); } } };
  const te = new TextEncoder, td = new TextDecoder;
  const b64 = u => { let s = ''; u = new Uint8Array(u); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const norm = s => s.trim().toLowerCase().normalize('NFC');
  const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function derive(pass, salt) {
    const k = await crypto.subtle.importKey('raw', te.encode(norm(pass)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(key, data) { const iv = rnd(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
  const open = (key, u) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12));
  async function lock(pass, data) { const salt = rnd(16); return { salt: b64(salt), box: b64(await seal(await derive(pass, salt), data)) }; }
  async function unlock(pass, l) { try { return new Uint8Array(await open(await derive(pass, un64(l.salt)), un64(l.box))); } catch { return null; } }

  // Код ученика можно набрать с любой «i»: I, İ, i, ı. Турецкая İ на русском и английском телефоне не набирается.
  const forms = p => { const c = norm(p).replace(/\s+/g, ''), i = c.replace(/\u0307/g, '').replace(/ı/g, 'i'); return [...new Set([norm(p), c, i, i.replace(/i/g, 'i\u0307')])]; };
  async function unlockAny(pass, l) { for (const p of forms(pass)) { const x = await unlock(p, l); if (x) return x; } return null; }

  let site = {}, role = '', ring = null, keys = {}, voice = 'w', token = '', branch = 'main';
  const A = () => (site.aud || {})[voice] || {};
  const join = (...a) => { const o = new Uint8Array(a.length * 32); a.forEach((x, i) => o.set(x, i * 32)); return o; };

  async function gh(path, body, method, raw) {
    let r;
    try { r = await fetch(API + path, { method: method || (body ? 'POST' : 'GET'), cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, body: body && JSON.stringify(body) }); }
    catch { throw Error('Нет связи с GitHub. Проверьте интернет и попробуйте ещё раз.'); }
    if (r.ok) return raw ? r.arrayBuffer() : r.json();
    const e = Error(r.status === 401 ? 'Ключ GitHub не подошёл или истёк. Сделайте новый.' : r.status === 403 || r.status === 404 ? 'Ключ GitHub не даёт права на этот сайт. Проверьте: выбран этот репозиторий и стоит Contents: Read and write.' : `GitHub ответил ошибкой ${r.status}. Попробуйте ещё раз.`);
    e.status = r.status; throw e;
  }
  // Одно изменение сайта = одна запись в истории. Если кто-то успел раньше, повторяем поверх его версии.
  async function commit(msg, fn) {
    for (let n = 0; ; n++) {
      const head = (await gh('/git/ref/heads/' + branch)).object.sha;
      const now = JSON.parse(td.decode(await gh(`/contents/data/site.json?ref=${head}`, null, 'GET', true)));
      const files = await fn(now) || [];
      const base = (await gh('/git/commits/' + head)).tree.sha;
      const tree = await gh('/git/trees', { base_tree: base, tree: [{ path: 'data/site.json', mode: '100644', type: 'blob', content: JSON.stringify(now) }, ...files.map(f => ({ path: f.path, mode: '100644', type: 'blob', sha: f.sha }))] });
      const c = await gh('/git/commits', { message: msg, tree: tree.sha, parents: [head] });
      try { await gh('/git/refs/heads/' + branch, { sha: c.sha }, 'PATCH'); site = now; return; }
      catch (e) { if (e.status !== 422 && e.status !== 409 || n > 3) throw e; }
    }
  }
  async function load() {
    if (token) { site = JSON.parse(td.decode(await gh('/contents/data/site.json?ref=' + branch, null, 'GET', true))); return; }
    const r = await fetch('data/site.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw Error('Не загрузился список аятов. Обновите страницу.');
    site = await r.json();
  }
  // ring: C, W, M по 32 байта; чего нет у этого человека, то null
  async function setRing(c, w, m) { ring = { c, w, m }; keys = { c: await aes(c), w: w && await aes(w), m: m && await aes(m) }; }
  const pack = () => ({ c: b64(ring.c), w: ring.w && b64(ring.w), m: ring.m && b64(ring.m) });
  const unpack = o => setRing(un64(o.c), o.w && un64(o.w), o.m && un64(o.m));
  const path = k => `data/audio/${voice}${k}_${A()[k][0]}.bin`;
  async function view() {
    const v = { ready: !!site.box, title: site.title || '', src: site.src || '', role, lg: site.lg || '', lx: site.lx || {} };
    if (role) { v.g = voice; v.audio = {}; for (const k in A()) v.audio[k] = A()[k]; }
    if (role) { v.notes = { ...site.n }; v.kinds = { ...site.k }; }
    if (role === 'editor') { v.voice = voice; v.code = td.decode(await open(keys.w, un64(site.code))); v.codeM = site.codeM ? td.decode(await open(keys.w, un64(site.codeM))) : ''; }
    return v;
  }
  const checkCode = c => { if (norm(c).length < 8 || norm(c).length > 40) throw Error('Код учениц: от 8 знаков. Лучше слово и цифры вместе.'); };
  const checkMen = b => { if (!b.codeM) return; if (norm(b.codeM).length < 8) throw Error('Код мужчин: от 8 знаков или оставьте пустым.'); if (norm(b.codeM) === norm(b.code)) throw Error('Коды для женщин и мужчин должны быть разными.'); };
  const womenBox = async c => ({ ...await lock(c, join(ring.c, ring.w)), code: b64(await seal(keys.w, te.encode(c.trim()))) });
  const menBox = async (c, v) => c ? { m: { v, ...await lock(c, join(ring.c, ring.m)) }, codeM: b64(await seal(keys.w, te.encode(c.trim()))) } : {};
  const checkPin = p => { if (!/^\d{6,12}$/.test(p)) throw Error('Пин-код: от 6 до 12 цифр.'); };
  const checkTitle = t => { t = t.trim().replace(/\s+/g, ' '); if (!t || t.length > 60) throw Error('Название сайта: от 1 до 60 знаков.'); return t; };
  async function checkToken(t) {
    token = t.trim();
    const r = await gh(''); branch = r.default_branch;
    if (!r.permissions || !r.permissions.push) throw Error('Ключ GitHub только для чтения. Нужно Contents: Read and write.');
  }
  async function become(pin) {
    ls.set('ed', await lock(pin, te.encode(JSON.stringify({ token, branch, ...pack() }))));
    session(true); role = 'editor'; ls.set('st', null);
  }
  // Пока вкладка открыта, пин-код повторно не спрашиваем.
  function session(on) { try { on ? sessionStorage.setItem(LS + 's', JSON.stringify({ token, branch, ...pack() })) : sessionStorage.removeItem(LS + 's'); } catch {} }
  function clear() { role = ''; tk = null; ring = null; keys = {}; voice = 'w'; token = ''; for (const k in cache) { URL.revokeObjectURL(cache[k]); delete cache[k]; } }

  const cache = {}, going = {};
  function url(k) {
    const p = path(k);
    if (cache[p]) return Promise.resolve(cache[p]);
    return going[p] = going[p] || (async () => {
      try {
        let buf, r = null;
        try { r = await fetch(p); } catch {}
        if (r && r.ok) buf = await r.arrayBuffer();
        else if (token) buf = await gh(`/contents/${p}?ref=${branch}`, null, 'GET', true); // только что поставлен, сайт ещё обновляется
        else throw Error(r ? 'Этот аят ещё загружается на сайт. Попробуйте через пару минут.' : 'Нет связи. Проверьте интернет.');
        const o = await open(keys[voice], new Uint8Array(buf));
        const old = Object.keys(cache); if (old.length > 40) { URL.revokeObjectURL(cache[old[0]]); delete cache[old[0]]; }
        return cache[p] = URL.createObjectURL(new Blob([o], { type: 'audio/mpeg' }));
      } finally { delete going[p]; }
    })();
  }

  // Пояснения к суре: один зашифрованный файл на суру.
  async function readNotes(s, v, fresh) { const key = keys.c;
    const o = { t: {}, p: {}, j: {}, z: {}, d: {}, f: {}, v: {}, m: {}, o: {} }; if (!v) return o;
    const p = `data/notes/${s}_${v}.bin`; let buf, r = null;
    if (!fresh) try { r = await fetch(p); } catch {}
    if (r && r.ok) buf = await r.arrayBuffer();
    else if (token) buf = await gh(`/contents/${p}?ref=${branch}`, null, 'GET', true);
    else throw Error('Пояснения не загрузились. Попробуйте через пару минут.');
    return { ...o, ...JSON.parse(td.decode(await open(key, new Uint8Array(buf)))) };
  }
  // Табель видит только учитель: у него свой случайный ключ, закрытый паролем табеля.
  // На телефоне учителя ключ хранится под ключом GitHub, который открывается только пин-кодом.
  let tk = null, tid = '';
  const tLock = async () => aes(await crypto.subtle.digest('SHA-256', te.encode('tabel' + token)));
  async function tKey() {
    // Номер табеля: если его создали заново, старый ключ на этом телефоне больше не годится.
    const id = site.tb && (site.tb.id || ''); if (tk && tid === id) return tk; tk = null;
    const x = ls.get('tk'); if (!x || !site.tb || (x.id || '') !== id) return null;
    try { tid = id; return tk = await aes(new Uint8Array(await open(await tLock(), un64(x.x || x)))); } catch { return null; }
  }
  async function readT(v) { return v ? { p: {}, m: {}, ...JSON.parse(td.decode(await open(tk, new Uint8Array(await gh(`/contents/data/tabel_${v}.bin?ref=${branch}`, null, 'GET', true))))) } : { p: {}, m: {} }; }
  let first = true;
  return {
    tabelState: async () => { await load(); return !site.tb ? 'new' : await tKey() ? 'ok' : 'ask'; },
    async tabelOpen(pass) {
      if (norm(pass).length < 10) throw Error('Пароль табеля: от 10 знаков.');
      let raw;
      if (!site.tb) { raw = rnd(32); const l = await lock(pass, raw); await commit('Создан табель', now => { if (now.tb) throw Error('Табель уже создан. Обновите страницу.'); now.tb = { ...l, t: 0, id: b64(rnd(9)) }; }); }
      else { raw = await unlock(pass, site.tb); if (!raw) throw Error('Пароль табеля не подошёл.'); }
      tid = site.tb.id || ''; tk = await aes(raw); ls.set('tk', { id: tid, x: b64(await seal(await tLock(), raw)) });
    },
    // Новый пароль закрывает тот же ключ: записи и уже открытые телефоны не меняются.
    async tabelPass(pass) {
      if (norm(pass).length < 10) throw Error('Пароль табеля: от 10 знаков.');
      await load(); if (!await tKey()) throw Error('Сначала откройте табель.');
      const x = ls.get('tk'), l = await lock(pass, new Uint8Array(await open(await tLock(), un64(x.x || x))));
      await commit('Новый пароль табеля', now => { if ((now.tb.id || '') !== tid) throw Error('Табель создан заново. Обновите страницу.'); now.tb = { ...now.tb, ...l }; });
    },
    async tabel() { await load(); return readT(site.tb.t); },
    // ops: [вид 'p' или 'm', номер, запись или null]
    async tabelSave(ops) {
      const t = Date.now(); let r;
      await commit('Табель', async now => {
        const old = now.tb.t; r = await readT(old);
        for (const [k, id, v] of ops) if (v) r[k][id] = v; else delete r[k][id];
        const u = await seal(tk, te.encode(JSON.stringify(r)));
        now.tb.t = t;
        return [{ path: `data/tabel_${t}.bin`, sha: (await gh('/git/blobs', { content: b64(u), encoding: 'base64' })).sha }, ...(old ? [{ path: `data/tabel_${old}.bin`, sha: null }] : [])];
      });
      return r;
    },
    known: () => !!ls.get('ed'), url,
    voice(v) { voice = v; try { localStorage.setItem(LS + 'voice', v); } catch {} return view(); },
    ready: k => { const p = A()[k] && path(k); return p && cache[p]; },
    // Готовит звук: шифрует и кладёт на GitHub, но ученикам он виден только после put().
    async stage(k, r) {
      const u = await seal(keys[voice], new Uint8Array(await r.blob.arrayBuffer()));
      return { k, vo: voice, d: Math.round(r.d * 10) / 10, sha: (await gh('/git/blobs', { content: b64(u), encoding: 'base64' })).sha };
    },
    async put(list) {
      const t = Date.now();
      await commit(`Звук: ${list.map(x => x.k).join(', ')}`.slice(0, 200), now => {
        const f = [];
        for (const x of list) { const m = now.aud[x.vo], o = m[x.k]; if (o) f.push({ path: `data/audio/${x.vo}${x.k}_${o[0]}.bin`, sha: null }); m[x.k] = [t, x.d]; f.push({ path: `data/audio/${x.vo}${x.k}_${t}.bin`, sha: x.sha }); }
        return f;
      });
      return { ...A() };
    },
    notes: s => readNotes(s, (site.n || {})[s]),
    // Фото и PDF к урокам: зашифрованы общим ключом. Файл попадает на сайт вместе с самой записью.
    async fileUp(blob) { const u = await seal(keys.c, new Uint8Array(await blob.arrayBuffer())); return { i: Date.now().toString(36) + b64(rnd(5)).replace(/\W/g, ''), sha: (await gh('/git/blobs', { content: b64(u), encoding: 'base64' })).sha }; },
    async file(i) {
      const p = `data/files/${i}.bin`; let buf, r = null;
      try { r = await fetch(p); } catch {}
      if (r && r.ok) buf = await r.arrayBuffer();
      else if (token) buf = await gh(`/contents/${p}?ref=${branch}`, null, 'GET', true);
      else throw Error(r ? 'Файл ещё загружается на сайт. Попробуйте через пару минут.' : 'Нет связи. Проверьте интернет.');
      return open(keys.c, new Uint8Array(buf));
    },
    async note(s, kind, a, text, fl) {
      const t = Date.now();
      await commit(`Пояснение: ${s}-${a === null ? 'все' : a}`, async now => {
        now.n = now.n || {};
        const old = now.n[s], o = await readNotes(s, old, true); o[kind] = o[kind] || {};
        if (a === null) Object.assign(o[kind], text); else if (text) o[kind][a] = text; else delete o[kind][a];
        const f = old ? [{ path: `data/notes/${s}_${old}.bin`, sha: null }] : [];
        now.k = now.k || {}; now.k[s] = Object.keys(o).filter(x => Object.keys(o[x]).length).join('');
        if (now.k[s]) {
          const u = await seal(keys.c, te.encode(JSON.stringify(o)));
          f.push({ path: `data/notes/${s}_${t}.bin`, sha: (await gh('/git/blobs', { content: b64(u), encoding: 'base64' })).sha }); now.n[s] = t;
        } else { delete now.n[s]; delete now.k[s]; }
        if (fl) { for (const x of fl.add) f.push({ path: `data/files/${x.i}.bin`, sha: x.sha }); for (const i of fl.del) f.push({ path: `data/files/${i}.bin`, sha: null }); }
        return f;
      });
      return { notes: { ...site.n }, kinds: { ...site.k } };
    },
    // Языки: открыть или закрыть язык ученикам и сохранить исправления учителя. Пустая строка возвращает слово из словаря.
    async lang(k, o) {
      await commit('Языки', now => {
        if ('on' in o) now.lg = ['c', 't'].filter(x => x === k ? o.on : (now.lg || '').includes(x)).join('');
        if (o.x) { now.lx = now.lx || {}; const m = now.lx[k] = now.lx[k] || {}; for (const r in o.x) o.x[r] ? m[r] = o.x[r].slice(0, 600) : delete m[r]; }
      });
      return view();
    },
    async api(a, b, q) {
      if (!crypto.subtle) throw Error('Откройте сайт по адресу, который начинается с https.');
      if (a === 'state') {
        if (first) {
          first = false;
          let s = null; try { s = JSON.parse(sessionStorage.getItem(LS + 's')); } catch {}
          if (s) { token = s.token; branch = s.branch; await unpack(s); role = 'editor'; try { voice = localStorage.getItem(LS + 'voice') === 'm' ? 'm' : 'w'; } catch {} }
        }
        try { await load(); } catch (e) { if (e.status !== 401 && e.status !== 403 && e.status !== 404) throw e; session(false); clear(); await load(); }
        const st = ls.get('st');
        if (role !== 'editor') { if (st && site.box && (st.g === 'm' ? site.m && st.v === site.m.v : st.v === site.v)) { await unpack(st); voice = st.g; role = 'student'; } else if (role) clear(); }
      }
      if (a === 'login') {
        const e = ls.get('ed');
        if (e && /^\d{6,12}$/.test(b.code)) {
          const x = await unlock(b.code, e);
          if (x) { const o = JSON.parse(td.decode(x)); token = o.token; branch = o.branch; try { await load(); } catch (er) { token = ''; throw er; } await unpack(o); role = 'editor'; try { voice = localStorage.getItem(LS + 'voice') === 'm' ? 'm' : 'w'; } catch {} session(true); return view(); }
        }
        await load();
        let g = 'w', x = await unlockAny(b.code, site);
        if (!x && site.m) { g = 'm'; x = await unlockAny(b.code, site.m); }
        if (!x) throw Error('Код не подошёл. Проверьте его и попробуйте ещё раз.');
        const c = x.slice(0, 32), y = x.slice(32);
        await setRing(c, g === 'w' ? y : null, g === 'm' ? y : null); voice = g; role = 'student'; ls.set('st', { g, v: g === 'm' ? site.m.v : site.v, ...pack() });
      }
      if (a === 'setup') {
        const title = checkTitle(b.title); checkCode(b.code); checkMen(b); checkPin(b.pin);
        if (norm(b.code) === b.pin || norm(b.codeM || '') === b.pin) throw Error('Пин-код и коды учеников должны быть разными.');
        try {
          await checkToken(b.token); await setRing(rnd(32), rnd(32), rnd(32));
          const l = { ...await womenBox(b.code), ...await menBox(b.codeM, 1) }, r = b64(await seal(keys.w, ring.m));
          await commit('Первая настройка сайта', now => { if (now.box) throw Error('Сайт уже настроен. Обновите страницу.'); Object.assign(now, { title, v: 1, ring: r, ...l, aud: { w: {}, m: {} } }); });
          await become(b.pin);
        } catch (e) { clear(); throw e; }
      }
      if (a === 'device') {
        checkPin(b.pin);
        try {
          await checkToken(b.token); await load();
          const m = await unlockAny(b.code, site); if (!m) throw Error('Код учениц не подошёл.');
          const w = m.slice(32); await setRing(m.slice(0, 32), w, new Uint8Array(await open(await aes(w), un64(site.ring)))); await become(b.pin);
        } catch (e) { clear(); throw e; }
      }
      if (a === 'logout') { session(false); ls.set('st', null); clear(); }
      if (a === 'delete') {
        const k = q.match(/k=([\d-]+[tpjzdvfme]?)/)[1];
        await commit('Удалён звук: ' + k, now => { const m = now.aud[voice], o = m[k]; if (!o) return; delete m[k]; return [{ path: `data/audio/${voice}${k}_${o[0]}.bin`, sha: null }]; });
      }
      if (a === 'settings') {
        const title = checkTitle(b.title); checkCode(b.code); checkMen(b); if (b.pin) checkPin(b.pin);
        const old = td.decode(await open(keys.w, un64(site.code))), oldM = site.codeM ? td.decode(await open(keys.w, un64(site.codeM))) : '';
        const l = norm(old) !== norm(b.code) ? await womenBox(b.code) : null, ch = norm(oldM) !== norm(b.codeM || ''), lm = ch && b.codeM ? await menBox(b.codeM, Date.now()) : null;
        await commit('Настройки сайта', now => { now.title = title; now.src = (b.src || '').slice(0, 200); if (l) { Object.assign(now, l); now.v++; } if (ch) { if (lm) Object.assign(now, lm); else { delete now.m; delete now.codeM; } } });
        if (b.pin) await become(b.pin);
      }
      return view();
    }
  };
})();
