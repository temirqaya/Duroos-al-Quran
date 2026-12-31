'use strict';
// Хранилище на GitHub. Звук лежит в папке data/audio зашифрованным.
// Открывает его ключ, спрятанный под кодом учеников. Записывать может только тот, у кого есть ключ GitHub.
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

  let site = {}, role = '', master = null, key = null, token = '', branch = 'main';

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
  const setMaster = async m => { master = m; key = await aes(m); };
  const path = k => `data/audio/${k}_${site.audio[k][0]}.bin`;
  async function view() {
    const v = { ready: !!site.box, title: site.title || '', src: site.src || '', role };
    if (role) { v.audio = {}; for (const k in site.audio) v.audio[k] = site.audio[k]; }
    if (role) { v.notes = { ...site.n }; v.kinds = { ...site.k }; }
    if (role === 'editor') v.code = td.decode(await open(key, un64(site.code)));
    return v;
  }
  const checkCode = c => { if (norm(c).length < 8 || norm(c).length > 40) throw Error('Код учеников: от 8 знаков. Лучше слово и цифры вместе.'); };
  const checkPin = p => { if (!/^\d{6,12}$/.test(p)) throw Error('Пин-код: от 6 до 12 цифр.'); };
  const checkTitle = t => { t = t.trim().replace(/\s+/g, ' '); if (!t || t.length > 60) throw Error('Название сайта: от 1 до 60 знаков.'); return t; };
  async function checkToken(t) {
    token = t.trim();
    const r = await gh(''); branch = r.default_branch;
    if (!r.permissions || !r.permissions.push) throw Error('Ключ GitHub только для чтения. Нужно Contents: Read and write.');
  }
  async function become(pin) {
    ls.set('ed', await lock(pin, te.encode(JSON.stringify({ token, branch, m: b64(master) }))));
    session(true); role = 'editor'; ls.set('st', null);
  }
  // Пока вкладка открыта, пин-код повторно не спрашиваем.
  function session(on) { try { on ? sessionStorage.setItem(LS + 's', JSON.stringify({ token, branch, m: b64(master) })) : sessionStorage.removeItem(LS + 's'); } catch {} }
  function clear() { role = ''; master = key = null; token = ''; for (const k in cache) { URL.revokeObjectURL(cache[k]); delete cache[k]; } }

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
        const o = await open(key, new Uint8Array(buf));
        const old = Object.keys(cache); if (old.length > 40) { URL.revokeObjectURL(cache[old[0]]); delete cache[old[0]]; }
        return cache[p] = URL.createObjectURL(new Blob([o], { type: 'audio/mpeg' }));
      } finally { delete going[p]; }
    })();
  }

  // Пояснения к суре: один зашифрованный файл на суру.
  async function readNotes(s, v, fresh) {
    const o = { t: {}, p: {}, j: {}, z: {}, d: {}, v: {} }; if (!v) return o;
    const p = `data/notes/${s}_${v}.bin`; let buf, r = null;
    if (!fresh) try { r = await fetch(p); } catch {}
    if (r && r.ok) buf = await r.arrayBuffer();
    else if (token) buf = await gh(`/contents/${p}?ref=${branch}`, null, 'GET', true);
    else throw Error('Пояснения не загрузились. Попробуйте через пару минут.');
    return { ...o, ...JSON.parse(td.decode(await open(key, new Uint8Array(buf)))) };
  }
  let first = true;
  return {
    known: () => !!ls.get('ed'), url,
    ready: k => { const p = site.audio && site.audio[k] && path(k); return p && cache[p]; },
    // Готовит звук: шифрует и кладёт на GitHub, но ученикам он виден только после put().
    async stage(k, r) {
      const u = await seal(key, new Uint8Array(await r.blob.arrayBuffer()));
      return { k, d: Math.round(r.d * 10) / 10, sha: (await gh('/git/blobs', { content: b64(u), encoding: 'base64' })).sha };
    },
    async put(list) {
      const t = Date.now();
      await commit(`Звук: ${list.map(x => x.k).join(', ')}`.slice(0, 200), now => {
        const f = [];
        for (const x of list) { const o = now.audio[x.k]; if (o) f.push({ path: `data/audio/${x.k}_${o[0]}.bin`, sha: null }); now.audio[x.k] = [t, x.d]; f.push({ path: `data/audio/${x.k}_${t}.bin`, sha: x.sha }); }
        return f;
      });
      return { ...site.audio };
    },
    notes: s => readNotes(s, (site.n || {})[s]),
    async note(s, kind, a, text) {
      const t = Date.now();
      await commit(`Пояснение: ${s}-${a}`, async now => {
        now.n = now.n || {};
        const old = now.n[s], o = await readNotes(s, old, true);
        if (text) o[kind][a] = text; else delete o[kind][a];
        const f = old ? [{ path: `data/notes/${s}_${old}.bin`, sha: null }] : [];
        now.k = now.k || {}; now.k[s] = Object.keys(o).filter(x => Object.keys(o[x]).length).join('');
        if (now.k[s]) {
          const u = await seal(key, te.encode(JSON.stringify(o)));
          f.push({ path: `data/notes/${s}_${t}.bin`, sha: (await gh('/git/blobs', { content: b64(u), encoding: 'base64' })).sha }); now.n[s] = t;
        } else { delete now.n[s]; delete now.k[s]; }
        return f;
      });
      return { notes: { ...site.n }, kinds: { ...site.k } };
    },
    async api(a, b, q) {
      if (!crypto.subtle) throw Error('Откройте сайт по адресу, который начинается с https.');
      if (a === 'state') {
        if (first) {
          first = false;
          let s = null; try { s = JSON.parse(sessionStorage.getItem(LS + 's')); } catch {}
          if (s) { token = s.token; branch = s.branch; await setMaster(un64(s.m)); role = 'editor'; }
        }
        try { await load(); } catch (e) { if (e.status !== 401 && e.status !== 403 && e.status !== 404) throw e; session(false); clear(); await load(); }
        const st = ls.get('st');
        if (role !== 'editor') { if (st && site.box && st.v === site.v) { await setMaster(un64(st.m)); role = 'student'; } else if (role) clear(); }
      }
      if (a === 'login') {
        const e = ls.get('ed');
        if (e && /^\d{6,12}$/.test(b.code)) {
          const x = await unlock(b.code, e);
          if (x) { const o = JSON.parse(td.decode(x)); token = o.token; branch = o.branch; try { await load(); } catch (er) { token = ''; throw er; } await setMaster(un64(o.m)); role = 'editor'; session(true); return view(); }
        }
        await load();
        const m = await unlock(b.code, site);
        if (!m) throw Error('Код не подошёл. Проверьте его и попробуйте ещё раз.');
        await setMaster(m); role = 'student'; ls.set('st', { v: site.v, m: b64(m) });
      }
      if (a === 'setup') {
        const title = checkTitle(b.title); checkCode(b.code); checkPin(b.pin);
        if (norm(b.code) === b.pin) throw Error('Пин-код и код учеников должны быть разными.');
        try {
          await checkToken(b.token); await setMaster(rnd(32));
          const l = await lock(b.code, master), code = b64(await seal(key, te.encode(b.code.trim())));
          await commit('Первая настройка сайта', now => { if (now.box) throw Error('Сайт уже настроен. Обновите страницу.'); Object.assign(now, { title, v: 1, ...l, code, audio: {} }); });
          await become(b.pin);
        } catch (e) { clear(); throw e; }
      }
      if (a === 'device') {
        checkPin(b.pin);
        try {
          await checkToken(b.token); await load();
          const m = await unlock(b.code, site); if (!m) throw Error('Код учеников не подошёл.');
          await setMaster(m); await become(b.pin);
        } catch (e) { clear(); throw e; }
      }
      if (a === 'logout') { session(false); ls.set('st', null); clear(); }
      if (a === 'delete') {
        const k = q.match(/k=([\d-]+[tpjzdv]?)/)[1];
        await commit('Удалён звук: ' + k, now => { const o = now.audio[k]; if (!o) return; delete now.audio[k]; return [{ path: `data/audio/${k}_${o[0]}.bin`, sha: null }]; });
      }
      if (a === 'settings') {
        const title = checkTitle(b.title); checkCode(b.code); if (b.pin) checkPin(b.pin);
        const old = td.decode(await open(key, un64(site.code)));
        const l = norm(old) !== norm(b.code) ? { ...await lock(b.code, master), code: b64(await seal(key, te.encode(b.code.trim()))) } : null;
        await commit('Настройки сайта', now => { now.title = title; now.src = (b.src || '').slice(0, 200); if (l) { Object.assign(now, l); now.v++; } });
        if (b.pin) await become(b.pin);
      }
      return view();
    }
  };
})();
