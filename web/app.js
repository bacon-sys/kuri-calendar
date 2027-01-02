// 栗子行事曆的畫面
(() => {
const C = Core, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)], now = () => Date.now();
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei', WD = C.WD;
const P = { l: 'M15 5l-7 7 7 7', r: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', find: 'M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13M15.500 15.500L21 21', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4a2 2 0 0 0 0-4M8 15a2 2 0 1 0 0 4a2 2 0 0 0 0-4', ok: 'M5 13l4 4L19 7', again: 'M20 11a8 8 0 1 0-2 6.500M20 5v6h-6', pen: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', bin: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', x: 'M6 6l12 12M18 6L6 18', pin: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21M12 7.500a2 2 0 1 0 0 4a2 2 0 0 0 0-4', text: 'M5 7h14M5 12h14M5 17h9', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', loop: 'M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1', book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 4v16', who: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8M4 21c0-4 3.500-6 8-6s8 2 8 6', cam: 'M4 7h11v10H4zM15 11l5-3v8l-5-3', side: 'M4 5h16v14H4zM10 5v14', dots: 'M6 12h.01M12 12h.01M18 12h.01', out: 'M14 5h5v5M19 5l-8 8M17 14v5H5V7h5', list: 'M9 7h11M9 12h11M9 17h11M4.500 7h.01M4.500 12h.01M4.500 17h.01' };
const SEED = '<svg viewBox="0 0 12 18" aria-hidden="true"><path fill="#3B332E" d="M6 0C10 5 12 9 10.500 14 9 18.500 3 18.500 1.500 14 0 9 2 5 6 0Z"/><path fill="none" stroke="#E8DCC4" stroke-width="1.100" d="M6 1v15M5 4c-2 4-2 8-1 11M7 4c2 4 2 8 1 11"/></svg>';
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const rb = (a, n, label, more = '') => `<button class="round" data-a="${a}" aria-label="${label}" title="${label}" ${more}>${ic(n)}</button>`;

// ---- 手機 App：行程走手機裡的日曆，只有待辦走網路 ----
const Ph = self.KuriPhone, N = Ph?.N; let may = Ph ? !!N.perm() : false;
const small = () => innerWidth <= 640;
// ---- 存在這台的設定和上次的內容 ----
const KEY = 'kuri-cal', DATA = 'kuri-cal-data';
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const cfg = load(KEY, { url: '', key: '', weeks: 3, first: 0, theme: 'auto', tab: 'cal', off: null, side: innerWidth > 900, view: innerWidth <= 640 ? 'week' : 'month', len: 60, last: '', bell: false, tlast: '', dm: [1440], wbg: 'wood', txt: 0, cal: '' });
/** 手機上行程的字：月曆字級、行高，一週字級、行高。 */
const TXT = [[10.5, 14, 13.5, 17], [12, 16, 14.5, 19], [13.5, 19, 16, 21]], txt = () => TXT[cfg.txt] || TXT[0];
/** 電腦上：字級、行高、日期那一行多高、時間格一小時多高。 */
const DTX = [[12, 17, 23, 44], [14, 20, 27, 50], [17, 23, 32, 54]], dtx = () => DTX[cfg.txt] || DTX[0];
const db = load(DATA, { cals: [], prefs: {}, ev: [], got: {}, box: [], seen: 0, todo: { lists: [], items: [], off: 1 }, did: [], rung: {} });
db.ev = db.ev.map(C.ready); db.got = {}; if (innerWidth <= 900) cfg.side = false;
const saveCfg = () => { keep(KEY, cfg); tell(); };
const tell = () => { if (!Ph) return; Ph.setDefault(cfg.dm); N.prefs(JSON.stringify({ off: [...offs()], bell: !!cfg.bell, theme: cfg.theme, first: cfg.first, clear: cfg.wbg === 'clear', ink: Object.fromEntries(Object.entries(inks).map(([k, n]) => [k, C.INK[n].slice(1)])), own: Object.fromEntries(Object.entries(C.OWN).map(([k, n]) => [k, C.INK[n].slice(1)])) })); };
const live = () => Ph ? may : !!cfg.key;
let dataT = 0; const saveData = (hard = false) => { clearTimeout(dataT); const f = () => { const a = now() - 45 * C.DAY, z = now() + 120 * C.DAY, o = { ...db, got: {}, ev: db.ev.filter(e => e.E > a && e.S < z).map(C.strip) }; if (!keep(DATA, o)) keep(DATA, { ...o, ev: o.ev.map(({ d, ...e }) => e) }); }; if (hard) f(); else dataT = setTimeout(f, 400); };

let date = C.ymd(now()), sel = date, pop = null, sheet = null, busy = 0, lost = false, sub = '', mood = null, ver = 0, slide = 0;
const found = new Map();
const today = () => C.ymd(now());

// ---- 連線 ----
class Net extends Error {}
const call = q => Ph && q.a[0] !== 't' ? Ph.call({ z: ZONE, ...q }) : net(q);
const net = async q => {
  if (!cfg.key) throw new Error('off');
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 70000); let r;
  try { const a = await fetch(cfg.url, { method: 'POST', body: JSON.stringify({ k: cfg.key, z: ZONE, ...q }), credentials: 'omit', signal: stop.signal }); r = await a.json(); }
  catch { throw new Net('連不上 Google'); } finally { clearTimeout(t); }
  if (!r.ok && r.error === 'key' && Ph) { cfg.key = ''; db.todo = { lists: [], items: [], off: 1 }; dirty(); saveCfg(); toast('待辦的密碼不能用了，請到設定重新連線。'); throw new Error('key'); }
  if (!r.ok && r.error === 'key') { sub = '密碼不對，或這台的密碼已經停用了。'; lost = false; hello(); throw new Error('key'); }
  if (!r.ok) throw new Error(r.error || '不明的錯誤');
  return r;
};
const human = m => /writer access|forbidden|403/i.test(m) ? '這本日曆你只能看，不能改' : /not found|404|deleted|410/i.test(m) ? 'Google 那邊已經沒有這個行程了' : /quota|rate|too many times/i.test(m) ? 'Google 說問得太頻繁了，等一下再試' : /lock|timeout/i.test(m) ? 'Google 忙線中，等一下再試' : /range is empty/i.test(m) ? '結束時間要比開始晚' : m;

// ---- 行程 ----
let memo = null, tmemo = null; const dirty = () => { memo = tmemo = null; };
/** 從清單移除的日曆：只是手帳裡不顯示，Google 那邊不動。用日曆的信箱記，換電腦也認得。 */
const calKey = c => c.g || c.id, isGone = c => !!db.prefs.gone?.includes(calKey(c)), kept = () => db.cals.filter(c => !isGone(c));
const offs = () => new Set([...(cfg.off || []), ...db.cals.filter(isGone).map(c => c.id)]);
const every = () => memo ??= C.layer(db.ev, db.box);
const jobs = () => tmemo ??= C.tasks(db.todo.items, db.did.filter(d => d.done === today()), db.box, today());
const shown = () => { const o = offs(), l = every().filter(e => !o.has(e.c)); return o.has('todo') || db.todo.off ? l : [...l, ...jobs().filter(t => t.ds)]; };
const byKey = k => every().find(e => e.key === k) || jobs().find(e => e.key === k) || found.get(k);
const calOf = id => db.cals.find(c => c.id === id);
let inks = {}; const tints = () => { const g = db.prefs.byG || {}; inks = C.tint(db.cals, { ...Object.fromEntries(db.cals.filter(c => c.g && g[c.g]).map(c => [c.id, g[c.g]])), ...db.prefs.ink }); tell(); };
const night = () => document.documentElement.dataset.tod === 'night';
const inkOf = n => C.INK[n]?.[night() ? 2 : 1] || C.INK.slate[1];
const ink = e => e.todo ? `--k:var(${e.ds && !e.done ? '--todoink' : '--soft'})` : `--k:${inkOf(e.k ? C.OWN[e.k] : inks[e.c])}`;
// 每本日曆一個小圖示。先看名字猜，自己選過的以選的為準。
const MARK = {
  book: 'M12 7C10 5.5 7 5 3.5 5.5v12.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5.5C17 5 14 5.5 12 7zM12 7v12.5',
  talk: 'M5.5 4.5h13a2.5 2.5 0 0 1 2.5 2.5v7.5a2.5 2.5 0 0 1-2.5 2.5H12l-5 4v-4H5.5A2.5 2.5 0 0 1 3 14.5V7a2.5 2.5 0 0 1 2.5-2.5zM8 9h8M8 12.7h5',
  home: 'M3.5 11.5L12 4l8.5 7.5M6 9.5V20h12V9.5M10 20v-5.5h4V20',
  school: 'M3 20h18M4.5 20v-7.5h4M19.5 20v-7.5h-4M8.5 20V9.5L12 7l3.5 2.5V20M12 7V2.5l4 1.5-4 1.5M12 20v-4',
  flag: 'M6 21.5V3.5M6 4.5c4-2 7.5 2 12.5 0v9.5c-5 2-8.5-2-12.5 0',
  lamp: 'M12 2v3.5M8.5 5.5h7M8.5 16.5h7M8.5 5.5C2 7 2 15 8.5 16.5M15.5 5.5c6.5 1.5 6.5 9.5 0 11M9 20.5v-4M12 21.5v-5M15 20.5v-4',
  desk: 'M5 5h14v10.5H5zM2.5 19h19', star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7l5.6-.7z' };
const MARKS = { book: '書本', talk: '對話框', home: '房子', school: '校舍', flag: '旗子', lamp: '燈籠', desk: '電腦', star: '星星' };
const pic = n => `<em class="im"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARK[n]}"/></svg></em>`;
const markOf = c => (MARK[db.prefs.mark?.[c?.id]] && db.prefs.mark[c.id]) || C.mark(c?.n || '', c?.p), im = c => pic(markOf(c)), imE = e => e.todo ? '' : im(calOf(e.c));
const calName = c => c.n + (c.loc ? '（只在手機）' : '');
/** 新行程放哪本：設定裡選的，不然就是 Google 帳號的主要日曆。 */
const home = () => { const w = kept().filter(c => c.w); return w.find(c => cfg.cal && (c.g || c.id) === cfg.cal) || w.find(c => c.p) || w.find(c => !c.loc) || w[0]; };
const shared = c => { const a = db.prefs.ask?.[c.id]; return a === undefined ? /全.{0,8}校|行事|共用/.test(c.n) : !!a; };
const canEdit = e => e.todo ? !e.x : !!calOf(e.c)?.w && !['birthday', 'fromGmail', 'workingLocation'].includes(e.x);
/** 已經結束的，畫淡一點。今天的待辦還沒做完就不算。 */
const old = e => (e.todo ? e.de < today() : e.E <= now()) ? 'past ' : '';
const nameOf = e => e.t || '沒有標題';
const no = e => e.g?.some(g => g.me && g.s === 'declined');

const range = (ms0) => { const a = ms0[0] + '-01', z = C.monthAdd(ms0.at(-1) + '-01', 1); return [C.ms(a), C.ms(z)]; };
const wanted = () => { const s = C.span(cfg.view, date, cfg.weeks, cfg.first), l = C.months(s.first, s.n); return [...new Set([...l, sel.slice(0, 7), today().slice(0, 7), C.plus(today(), 8).slice(0, 7)])].sort(); };
const runs = l => { const o = []; for (const m of l) { const p = o.at(-1); if (p && C.monthAdd(p.at(-1) + '-01', 1).slice(0, 7) === m) p.push(m); else o.push([m]); } return o; };
const grab = async list => {
  const v = ver, [a, z] = range(list), skip = [...offs()], r = await call({ a: 'pull', from: new Date(a).toISOString(), to: new Date(z).toISOString(), skip });
  if (v !== ver) return grab(list); // 抓的途中剛好改了東西，重抓才不會蓋回舊的
  db.cals = r.cals; db.prefs = r.prefs || {}; if (cfg.off === null) { cfg.off = r.cals.filter(c => !c.on).map(c => c.id); saveCfg(); }
  const ids = new Set(r.cals.map(c => c.id)); db.ev = C.merge(db.ev, r.events.map(C.ready), a, z, new Set([...skip, ...Object.keys(r.bad)])).filter(e => ids.has(e.c));
  for (const m of list) db.got[m] = now(); db.seen = now(); lost = false; tints(); dirty(); saveData();
  if (Object.keys(r.bad).length) toast(`「${Object.keys(r.bad).map(i => calOf(i)?.n || '').join('、')}」這次沒讀到，先顯示上次的。`);
};
const grabTodo = async () => { if (!cfg.key) return; const r = await call({ a: 'todo' }); db.todo = r.off ? { lists: [], items: [], off: 1 } : { lists: r.lists, items: r.items, off: 0 }; db.todoAt = now(); dirty(); saveData(); };
let pulling = null;
const pull = (force = false) => pulling ??= (async () => {
  const need = wanted().filter(m => force || now() - (db.got[m] || 0) > 4 * C.MIN), todo = !!cfg.key && (force || now() - (db.todoAt || 0) > 4 * C.MIN); if (!live() || (!need.length && !todo)) return;
  busy++; mark();
  try { const t = todo ? grabTodo().catch(x => { db.todoAt = now(); return x; }) : null; for (const l of runs(need)) await grab(l); const bad = await t; if (bad instanceof Net) throw bad; paint(); rePop(); ringing(); }
  catch (x) { if (x instanceof Net) { lost = true; paint(); } else if (x.message !== 'key') { toast('讀取沒成功：' + human(x.message)); } return; }
  finally { busy--; mark(); }
  setTimeout(async () => { try { for (const d of [1, -1]) { const m = C.monthAdd((d > 0 ? wanted().at(-1) : wanted()[0]) + '-01', d).slice(0, 7); if (!db.got[m]) { await grab([m]); } } } catch { /* 先不管，翻到再抓 */ } }, 600);
})().finally(() => { pulling = null; if (!lost && live() && wanted().some(m => !db.got[m])) pull(); });
const mark = () => { const b = $('[data-a=again]'); if (b) b.classList.toggle('spin', busy > 0 || db.box.length > 0); };

// ---- 送出改動：先畫出來，再依序送 ----
const send = (q, ev, more = {}) => { const op = { id: C.newId().slice(4, 20), q, ev, ...more }; db.box.push(op); dirty(); saveData(true); paint(); pump(); return op; };
let pumping = false, retry = 0;
const pump = async () => {
  if (pumping || !db.box.length || !live()) return; pumping = true; clearTimeout(retry); mark();
  while (db.box.length) {
    const op = db.box[0], q = op.q; let r;
    try { r = await call({ ...q, o: op.id }); }
    catch (x) {
      if (x instanceof Net) { lost = true; retry = setTimeout(pump, 20000); paint(); break; }
      if (x.message === 'key') break;
      db.box.shift(); dirty(); saveData(true); paint();
      toast(`「${C.cutText(op.name, 12)}」沒有存進去：${human(x.message)}`, op.form ? ['重新打開', () => edit(op.form)] : null, 12000); continue;
    }
    ver++; lost = false;
    if (q.a[0] === 't') { if (r.ev) { const t = r.ev, done = op.ev?.done; db.todo.items = db.todo.items.filter(i => i.id !== q.id && i.id !== t.id); db.did = db.did.filter(i => i.id !== t.id); if (done) db.did.push({ ...t, done }); else db.todo.items.push(t); } else db.todo.items = db.todo.items.filter(i => i.id !== q.id); db.box.shift(); dirty(); saveData(true); paint(); continue; }
    if (q.a === 'del') { db.ev = db.ev.filter(e => !C.hit(op, e)); if (r.undo) toast(`刪掉了「${C.cutText(op.name, 12)}」`, ['復原', () => send({ a: 'back', ...r.undo }, null, { name: op.name })]); }
    else if (r.ev && !q.v?.rr?.length && (!q.r || q.scope === 'one')) { const e = C.ready(r.ev); db.ev = [...db.ev.filter(x => !(x.id === e.id && (x.c === e.c || x.c === q.c))), e]; }
    else { const l = new Set(Object.keys(db.got)); db.got = {}; try { for (const g of runs([...new Set([...wanted(), ...[...l].filter(m => wanted().includes(m))])].sort())) await grab(g); } catch { /* 等下一次更新 */ } }
    db.box.shift(); dirty(); saveData(true); if (op.done) op.done(); paint();
  }
  pumping = false; mark();
};

// ---- 電腦提醒：栗子開著的時候才會跳 ----
const canBell = () => !Ph && 'Notification' in self;
const ringing = (quietly = false) => {
  if (!cfg.bell || !canBell() || Notification.permission !== 'granted') return; const t = now(), o = offs(), due = C.ring(every().filter(e => !o.has(e.c) && !no(e)), e => calOf(e.c)?.m, db.rung, t); if (!due.length) return;
  for (const d of due) db.rung[d.k] = d.e.E; for (const k in db.rung) if (db.rung[k] < t - C.DAY) delete db.rung[k]; saveData(true); if (quietly) return;
  const l = [...new Map(due.map(d => [d.e.key, d.e])).values()];
  if (l.length > 2) note(`有 ${l.length} 件事要提醒你`, l.slice(0, 7).map(e => `${C.until(e, t)}　${nameOf(e)}`).join('\n'), 'many', l[0]); else for (const e of l) note(nameOf(e), `${C.until(e, t)}${e.l ? '・' + e.l : ''}`, e.key, e);
};
const note = async (title, body, tag, e) => { const o = { body, tag: 'kuri-' + tag, icon: 'icon-192.png', requireInteraction: true, data: { d: e?.ds, k: e?.key } }; try { const r = await navigator.serviceWorker?.getRegistration(); if (r?.active) return await r.showNotification(title, o); } catch { /* 改用下面的方式 */ } const n = new Notification(title, o); n.onclick = () => { focus(); show(o.data); n.close(); }; };
const show = d => { if (!d?.d) return; sel = d.d; cfg.tab = 'day'; go(d.d); setTimeout(() => openPop(d.k, $(`#view [data-k="${CSS.escape(d.k)}"]`)), 80); };
navigator.serviceWorker?.addEventListener('message', e => e.data?.kuri && show(e.data.kuri));

// ---- 栗子 ----
const LINES = [[6, '伸個懶腰，[繼續加油]。'], [9, '哈——欠。'], [1, '肚子借你[摸一下]。'], [8, '我在這裡[看著]，不會漏掉的。'], [0, '要記什麼嗎？按 [N] 就可以新增。'], [6, '等一下一起[吃瓜子]好嗎？'], [0, '拖著行程就能[換日期]喔。']];
const nap = () => { const h = new Date().getHours(); return h >= 23 || h < 6; };
const pet = (k, st = '') => `<div class="pet" data-a="poke" style="width:${250 * k}px;height:${262 * k}px;${st}" title="栗子"><canvas data-s="${k}"></canvas></div>`;
const talk = t => C.phrases(t).map(p => `${/^\s/.test(p) ? ' ' : ''}<span>${esc(p.trim()).replace(/\[(.+?)\]/g, '<em>$1</em>')}</span>${/\s$/.test(p) ? ' ' : ''}`).join('');
const pets = () => { for (const c of $$('.pet canvas')) { Kuri.draw(c, c.dataset.p ? JSON.parse(c.dataset.p) : mood ? { seeds: 0, pose: mood.pose } : nap() ? { seeds: 0, pose: 0, asleep: true } : { seeds: 0, pose: 0 }); c.style.transform = `scale(${c.dataset.s})`; } };
const kuri = () => { const big = cfg.tab === 'cal' && innerHeight > 840, t = mood ? mood.t : C.say(shown(), cfg.tab === 'day' ? sel : today(), now()); return big ? `<div class="kuri big"><p class="say">${talk(t)}</p>${pet(.58)}</div>` : `<div class="kuri">${pet(innerHeight < 700 ? .25 : .35)}<p class="say">${talk(t)}</p></div>`; };

// ---- 左頁 ----
const left = () => {
  const s = C.span(cfg.view, date, cfg.weeks, cfg.first), z = C.plus(s.first, s.n - 1), m = C.span('month', date, 0, cfg.first), heads = Array.from({ length: 7 }, (_, i) => WD[(i + cfg.first) % 7]);
  const mini = `<div class="mini">${heads.map(h => `<span>${h}</span>`).join('')}${Array.from({ length: 42 }, (_, i) => { const d = C.plus(m.first, i); return `<button data-a="go" data-d="${d}" class="${d === today() ? 't' : ''} ${cfg.view !== 'month' && d >= s.first && d <= z ? 'in' : ''} ${d === sel && d !== today() ? 'sel' : ''} ${d.slice(0, 7) !== date.slice(0, 7) ? 'o' : ''}" aria-label="${C.full(d)}">${C.num(d)}</button>`; }).join('')}</div>`;
  const tab = `<div class="tab"><button data-a="tab" data-t="cal" aria-pressed="${cfg.tab === 'cal'}">日曆</button><button data-a="tab" data-t="day" aria-pressed="${cfg.tab === 'day'}">${sel === today() ? '今天' : C.md(sel)}</button></div>`;
  return `<aside class="L"><div class="Lh"><h2>${C.mon(date)}月<small>${date.slice(0, 4)}</small></h2>${rb('mini', 'l', '上個月', 'data-n="-1"')}${rb('mini', 'r', '下個月', 'data-n="1"')}</div>${mini}${tab}<div class="low">${cfg.tab === 'day' ? leaf() : cals()}</div>${kuri()}</aside>`;
};
const cals = () => { const o = offs(); return kept().map(c => `<div class="cal" style="--k:${inkOf(inks[c.id])}"><button role="checkbox" aria-checked="${!o.has(c.id)}" data-a="cal" data-c="${esc(c.id)}"><i>${ic('ok')}</i>${im(c)}<span title="${esc(calName(c))}">${esc(calName(c))}</span></button>${rb('calset', 'dots', c.n + '的設定', `data-c="${esc(c.id)}"`)}</div>`).join('') + (db.todo.off || !db.cals.length ? '' : `<div class="cal" style="--k:var(--soft)"><button role="checkbox" aria-checked="${!o.has('todo')}" data-a="cal" data-c="todo"><i>${ic('ok')}</i><span>待辦</span></button></div>${small() ? '' : spare()}`) || '<p class="soft">正在讀取日曆…</p>'; };
const tick = e => `<button class="tick" data-a="tick" data-k="${esc(e.key)}" aria-label="${e.done ? '還沒做完' : '完成'}：${esc(nameOf(e))}" aria-pressed="${!!e.done}">${e.done ? SEED : `<i>${e.late ? '!' : ''}</i>`}</button>`;
let idle = false;
const qt = e => `<div class="q T ${e.ds && !e.done ? 'due' : ''} ${old(e)}${e.wait ? 'wait' : ''} ${e.done ? 'done' : ''}" style="${ink(e)}">${tick(e)}<button data-a="open" data-k="${esc(e.key)}" title="${esc(full(e))}"><b>${esc(nameOf(e))}</b>${e.late ? `<small class="red">${C.md(e.due)} 就該做了</small>` : ''}</button></div>`;
const extra = e => { const a = [e.bar ? e.ds !== e.de ? `${C.md(e.ds)} 到 ${C.md(e.de)}` : '' : small() ? `到 ${C.hm(e.E)}` : '', esc(e.l || '')].filter(Boolean).join('・'), d = C.words(e.d).trim(); if (!small()) { const m = [a, esc(d.replace(/\s+/g, ' '))].filter(Boolean).join('・'); return m ? `<small>${m}</small>` : ''; } return (a ? `<small>${a}</small>` : '') + (d ? `<small class="memo">${esc(d)}</small>` : ''); };
/** 滑鼠移上去看到的全部內容。 */
const full = e => [nameOf(e), e.todo || e.bar ? '' : `${C.hm(e.S)}–${C.hm(e.E)}`, e.l, C.words(e.d).trim()].filter(Boolean).join('\n');
/** 沒有日期的待辦。手機放在今天的清單下面，電腦放在「日曆」那一頁，因為電腦的日曆紙只列行程。 */
const spare = () => { const l = db.todo.off || offs().has('todo') ? [] : jobs().filter(t => !t.ds); return l.length ? `<button class="plus" data-a="free" aria-expanded="${idle}">${ic('list')}有空再做　${l.length} 件</button>${idle ? l.map(qt).join('') : ''}` : ''; };
const leaf = () => {
  const ph = small(), l = C.dayList(shown(), sel).filter(e => ph || !e.todo), go = [rb('leaf', 'l', '前一天', 'data-n="-1"'), rb('leaf', 'r', '後一天', 'data-n="1"')];
  const head = ph ? `<h3>${C.num(sel)}<small>${C.mon(sel)} 月 <br>星期${WD[C.wday(sel)]}</small>${go.join('')}</h3>` : `<div class="clip"><i></i><i></i></div><h3><b>${C.num(sel)}</b><small class="m">${C.mon(sel)} 月</small><small class="d">星期${WD[C.wday(sel)]}</small>${go.join('')}</h3>`;
  return `<section class="leaf ${ph ? '' : 'tear'}">${head}${l.map(e => e.todo ? qt(e) : `<button class="q ${old(e)}${e.wait ? 'wait' : ''}" style="${ink(e)}" data-a="open" data-k="${esc(e.key)}"><s>${e.bar ? '整天' : C.hm(e.S)}</s>${imE(e)}<span title="${esc(full(e))}"><b>${esc(nameOf(e))}</b>${extra(e)}</span></button>`).join('') || '<p class="soft" style="padding:8px 0 12px;border-top:1.5px solid var(--line)">沒有行程</p>'}${db.cals.some(c => c.w) ? `<button class="plus" data-a="new" data-d="${sel}">${ic('plus')}這天新增</button>` : ''}${ph && sel === today() ? spare() : ''}${ph ? '' : '<u class="curl"></u>'}</section>`;
};

// ---- 右頁 ----
const NUM = '〇一二三四五六';
const top = () => `<header class="bar">${rb('side', 'side', cfg.side ? '收起左頁' : '打開左頁')}<h1>${C.title(cfg.view, date, cfg.weeks, cfg.first)}</h1><span class="row" style="gap:0">${rb('step', 'l', '往前', 'data-n="-1"')}${rb('step', 'r', '往後', 'data-n="1"')}</span><button class="ghost" data-a="today">今天</button><span class="grow"></span><div class="seg">${[['day', '日'], ['week', '週'], ['weeks', NUM[cfg.weeks] + '週'], ['month', '月']].map(([v, n]) => `<button data-a="view" data-v="${v}" aria-pressed="${cfg.view === v}">${n}</button>`).join('')}</div><span class="tools">${rb('again', 'again', '和 Google 同步')}${rb('find', 'find', '搜尋')}${rb('set', 'gear', '設定')}</span><button class="btn" data-a="new">${ic('plus')}新增</button></header>${lost ? `<div class="note"><span>現在連不上 Google，先看上次的內容。${db.box.length ? `有 ${db.box.length} 個改動等著送出。` : ''}</span><button class="ghost" data-a="again">再試一次</button></div>` : ''}`;
const ev = e => e.todo ? `<div class="ev T ${e.done ? '' : 'due'} ${old(e)}${e.wait ? 'wait' : ''} ${e.done ? 'done' : ''}" style="${ink(e)}" role="button" tabindex="0" data-a="open" data-k="${esc(e.key)}" title="${esc(nameOf(e))}">${tick(e)}<span>${esc(nameOf(e))}</span></div>` : `<div class="ev ${old(e)}${e.wait ? 'wait' : ''} ${no(e) ? 'no' : ''}" style="${ink(e)}" role="button" tabindex="0" data-a="open" data-k="${esc(e.key)}" title="${C.hm(e.S)}–${C.hm(e.E)} ${esc(nameOf(e))}"><i></i><s>${C.hm(e.S)}</s><span>${esc(nameOf(e))}</span></div>`;
const cls = d => `${C.wday(d) % 6 === 0 ? 'we' : ''} ${d === today() ? 'now' : ''} ${d === sel && (d !== today() || cfg.tab === 'day') && cfg.side ? 'sel' : ''}`;
const grid = box => {
  const s = C.span(cfg.view, date, cfg.weeks, cfg.first), rows = s.n / 7, small = innerWidth <= 900, ph = innerWidth <= 640, head = ph ? 18 : small ? 27 : dtx()[2], h = (box.clientHeight - (ph ? 22 : small ? 26 : 24)) / rows, room = h - head - 1.5, low = ph ? txt()[1] : small ? 17 : dtx()[1], max = Math.max(1, Math.floor(room / low)), lh = Math.max(low, Math.min(low + 3, Math.floor(room / max))), list = shown(); let o = '';
  for (let r = 0; r < rows; r++) {
    const a = C.plus(s.first, r * 7), w = C.week(a, list);
    const f = Array.from({ length: 7 }, (_, i) => C.fit(w, i, max, true)), edge = i => ph ? i ? 2.5 : 1.5 : 4, end = ph ? 1.5 : 4;
    o += `<div class="W">${f.map((x, i) => { const d = C.plus(a, i), dep = Math.min(w.depth(i), x.lanes); return `<div class="C ${cls(d)} ${cfg.view === 'month' && d.slice(0, 7) !== date.slice(0, 7) ? 'out' : ''}" data-a="pick" data-d="${d}"><div class="n"><b>${C.num(d) === 1 && !(ph && cfg.view === 'month' && d.slice(0, 7) === date.slice(0, 7)) || (r === 0 && i === 0 && cfg.view !== 'month') ? C.md(d) : C.num(d)}</b>${ph ? x.more ? `<small>+${x.more}</small>` : '' : `${x.more ? `<button class="more" data-a="rest" data-d="${d}">${small || cfg.txt > 1 ? '+' + x.more : `還有 ${x.more} 件`}</button>` : ''}<button class="nw" data-a="new" data-d="${d}" aria-label="${C.full(d)}新增行程" tabindex="-1">${ic('plus')}</button>`}</div><div style="height:${dep * lh}px"></div>${w.days[i].slice(0, x.show).map(ev).join('')}</div>`; }).join('')}`
      + w.bars.map(b => { // 某一天放不下這一層，就在那裡斷開
        const out = []; let from = -1; for (let i = b.a; i <= b.z + 1; i++) { const ok = i <= b.z && b.l < f[i].lanes; if (ok && from < 0) from = i; if (!ok && from >= 0) { out.push([from, i - 1]); from = -1; } }
        return out.map(([p, q]) => `<div class="B ${b.pre && p === b.a ? 'pre' : ''} ${b.post && q === b.z ? 'post' : ''} ${old(b.e)}${b.e.wait ? 'wait' : ''}" style="${ink(b.e)};left:calc(${p}*100%/7 + ${b.pre && p === b.a ? 0 : edge(p)}px);width:calc(${q - p + 1}*100%/7 - ${(b.pre && p === b.a ? 0 : edge(p)) + (b.post && q === b.z ? 0 : end)}px);top:${head + b.l * lh}px" role="button" tabindex="0" data-a="open" data-k="${esc(b.e.key)}" title="${esc(nameOf(b.e))}">${b.e.a ? '' : C.hm(b.e.S) + ' '}${esc(nameOf(b.e))}</div>`).join('');
      }).join('') + '</div>';
  }
  box.style.setProperty('--lh', lh + 'px');
  box.innerHTML = `<div class="dow">${Array.from({ length: 7 }, (_, i) => `<span>${small ? '' : '星期'}${WD[(i + cfg.first) % 7]}</span>`).join('')}</div>${o}`;
};
let HH = 54, toNow = false; // toNow：按了「今天」，捲到現在
const times = (box, y) => {
  const s = C.span(cfg.view, date, 1, cfg.first), days = Array.from({ length: s.n }, (_, i) => C.plus(s.first, i)), list = shown().map(e => e.todo ? { ...e, bar: true } : e), w = C.week(s.first, list, s.n), depth = Math.max(0, ...days.map((_, i) => w.depth(i))), ph = small(), lh = ph ? 26 : dtx()[1] + 2, one0 = ph ? 42 : dtx()[0] * 2.5 + 2, tiny0 = ph ? 24 : dtx()[0] + 7; HH = ph ? 54 : dtx()[3];
  const blocks = d => { const a = C.ms(d), z = a + C.DAY; return C.columns(list.filter(e => !e.bar && e.ds <= d && e.de >= d).map(e => ({ ...e, S: Math.max(e.S, a), E: Math.min(e.E, z), S0: e.S, E0: e.E }))).map(({ e, col, n }) => { const t = (e.S - a) / C.HOUR * HH, h = Math.max(ph ? 20 : dtx()[0] + 3, (e.E - e.S) / C.HOUR * HH - 2), one = h < one0; return `<div class="blk ${h < tiny0 ? 'tiny' : ''} ${one ? 'one' : ''} ${old(e)}${e.wait ? 'wait' : ''} ${no(e) ? 'no' : ''}" style="${ink(e)};top:${t}px;height:${h}px;left:calc(${col}*(100% - 8px)/${n} + 2px);width:calc((100% - 8px)/${n} - 2px)" role="button" tabindex="0" data-a="open" data-k="${esc(e.key)}" title="${C.hm(e.S0)}–${C.hm(e.E0)} ${esc(nameOf(e))}"><b>${n === 1 || (s.n === 1 && n < 3) ? imE(e) : ''}${esc(nameOf(e))}</b>${one ? '' : `<small>${n > 1 ? C.hm(e.S0) : `${C.hm(e.S0)} – ${C.hm(e.E0)}`}${e.l && n === 1 && h > 62 ? '・' + esc(e.l) : ''}</small>`}${canEdit(e) ? '<u></u>' : ''}</div>`; }).join(''); };
  const t = now(), nl = `<div class="nowline" style="top:${(t - C.ms(today())) / C.HOUR * HH}px">${pet(.2)}</div>`;
  box.style.cssText = `--n:${s.n};--hh:${HH}px;--lh:${lh}px`;
  box.innerHTML = `<div class="Th"><span></span>${days.map(d => `<button class="${cls(d)}" data-a="pick" data-d="${d}">星期${WD[C.wday(d)]}<b>${C.num(d)}</b></button>`).join('')}</div><div class="Ta" style="height:${depth * lh + 7}px"><small>整天</small>${days.map(d => `<div data-a="newday" data-d="${d}"></div>`).join('')}${w.bars.map(b => `<div class="B ${b.e.todo ? b.e.done ? 'T done' : 'T due' : ''} ${b.pre ? 'pre' : ''} ${b.post ? 'post' : ''} ${old(b.e)}${b.e.wait ? 'wait' : ''}" style="${ink(b.e)};border-left:0;left:calc(58px + ${b.a}*(100% - 58px)/${s.n} + 4px);width:calc(${b.z - b.a + 1}*(100% - 58px)/${s.n} - 8px);top:${3 + b.l * lh}px" role="button" tabindex="0" data-a="open" data-k="${esc(b.e.key)}">${b.e.todo ? tick(b.e) : imE(b.e)}${esc(nameOf(b.e))}</div>`).join('')}</div><div class="Ts"><div class="Tb"><div class="hours">${Array.from({ length: 23 }, (_, i) => `<span style="top:${(i + 1) * HH}px">${i + 1}:00</span>`).join('')}</div>${days.map(d => `<div class="col ${cls(d)}" data-d="${d}">${blocks(d)}${d === today() ? nl : ''}</div>`).join('')}</div></div>`;
  const q = $('.Ts', box); box.style.setProperty('--sb', q.offsetWidth - q.clientWidth + 'px'); const jump = !(y >= 0) || toNow; toNow = false;
  if (!jump) q.scrollTop = y; else if (days.includes(today())) q.scrollTop = Math.max(0, (t - C.ms(today())) / C.HOUR * HH - q.clientHeight * .4); else { const f = Math.min(...list.filter(e => !e.bar && e.ds >= days[0] && e.ds <= days.at(-1)).map(e => (e.S - C.ms(e.ds)) / C.HOUR), 8); q.scrollTop = Math.max(0, f - .4) * HH; }
};

const theme = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60, n = cfg.theme === 'night' || (cfg.theme === 'auto' && (h >= 18.5 || h < 6)); document.documentElement.dataset.tod = n ? 'night' : 'day'; $('meta[name=theme-color]').content = n ? '#2B3149' : '#C79A63'; };
let drag = null;
const paint = () => {
  if (mood?.now) mood.t = C.say(shown(), cfg.view === 'day' ? date : today(), now()); // 說到一半換天，話也要跟著換
  if (!live() || drag || $('.hello')) return; theme();
  if (small()) return phone();
  const y = $('.Ts')?.scrollTop ?? -1, same = $('.Ts')?.dataset.v === cfg.view, low = $('.low')?.scrollTop || 0, f = document.activeElement?.dataset?.k;
  const time = cfg.view === 'day' || cfg.view === 'week';
  $('#view').innerHTML = `<div class="book ${cfg.side ? '' : 'solo'}" style="--df:${dtx()[0]}px;--nh:${dtx()[2] - 2}px">${cfg.side ? left() + `<div class="ring">${'<i></i>'.repeat(Math.max(6, Math.round(innerHeight / 66)))}</div>` : ''}<main class="R">${top()}<div class="${time ? 'TG' : 'G'}"></div></main></div>`;
  const g = $(time ? '.TG' : '.G'); if (time) { times(g, same ? y : -1); $('.Ts').dataset.v = cfg.view; } else grid(g);
  if ($('.low')) $('.low').scrollTop = low; if (f && !sheet) $(`[data-k="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  pets(); mark();
};
/** 左頁日曆紙照現在的樣子描一張，蓋在原來的位置。放在 body，重畫左頁時才不會被清掉。 */
const copyLeaf = () => {
  const a = $('.L .tear'), low = a?.closest('.low'); if (!a) return null;
  const r = a.getBoundingClientRect(), q = low.getBoundingClientRect(), top = Math.max(r.top + 13, q.top), e = document.createElement('div'), c = a.cloneNode(true); if (q.bottom - top < 20) return null;
  e.className = 'flying'; e.inert = true; e.setAttribute('aria-hidden', 'true'); e.style.cssText = `left:${r.left}px;top:${top}px;width:${r.width}px;height:${Math.min(r.bottom, q.bottom) - top}px`; c.style.cssText = `margin:${r.top - top}px 0 0;height:${r.height}px`; e.append(c); return e;
};
/** 換一天：往後是把今天這張撕下來，往前是把撕掉的那張貼回去。 */
const tear = (n, turn) => {
  document.querySelectorAll('.flying').forEach(e => e.remove());
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, was = still ? null : copyLeaf(); turn(); if ($('.low')) $('.low').scrollTop = 0; if (!was) return;
  const off = [{ transform: 'none', opacity: 1 }, { transform: 'translate(3px,7px) rotate(2.5deg)', opacity: 1, offset: .28 }, { transform: 'translate(34px,120px) rotate(11deg)', opacity: 1, offset: .76 }, { transform: 'translate(46px,170px) rotate(15deg)', opacity: 0 }], up = n > 0 ? was : copyLeaf(); if (!up) return;
  if (n < 0) { const h = Math.max(...[was, up].map(e => parseFloat(e.style.height))); was.style.height = h + 'px'; was.firstChild.style.height = h + 13 + 'px'; document.body.append(was); was.animate([{ opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 420, fill: 'both' }); } document.body.append(up);
  up.animate(n > 0 ? off : [...off].reverse().map(k => k.offset ? { ...k, offset: 1 - k.offset } : k), { duration: n > 0 ? 520 : 420, easing: n > 0 ? 'ease-in' : 'ease-out', fill: 'both' }).onfinish = () => { was.remove(); up.remove(); };
};
// ---- 手機版面：一天一格，栗子在第八格 ----
let greeted = false; // 每次打開 App，栗子先說一句今天的事，之後點牠才說
const phone = () => {
  const time = cfg.view === 'day', wk = cfg.view === 'week'; if (!wk && !greeted && db.seen && !$('#toast').classList.contains('on')) { greeted = true; if (!mood) ACT.say(5000); }
  const y = $('.Ts')?.scrollTop ?? -1, same = $('.Ts')?.dataset.v === 'day';
  const t = cfg.view === 'month' ? `${date.slice(0, 4)} 年 ${C.mon(date)} 月` : time ? `${C.mon(date)} 月 ${C.num(date)} 日` : (() => { const p = C.span(cfg.view, date, cfg.weeks, cfg.first); return `${C.md(p.first)} – ${C.md(C.plus(p.first, p.n - 1))}`; })();
  $('#view').innerHTML = `<div class="P" style="--mf:${txt()[0]}px;--wf:${txt()[2]}px"><header class="Ph">${rb('step', 'l', '往前', 'data-n="-1"')}<h1>${t}</h1><button class="ghost" data-a="today">今天</button>${rb('step', 'r', '往後', 'data-n="1"')}${rb('find', 'find', '搜尋行程')}${rb('menu', 'gear', '日曆和設定')}</header>${lost ? `<div class="note"><span>連不上 Google${Ph ? ' Tasks' : ''}，先看上次的內容。</span><button class="ghost" data-a="again">再試</button></div>` : ''}${time ? strip() : ''}<div class="Pb ${time ? 'TG' : wk ? 'cells' : 'G'} ${slide ? slide > 0 ? 'fwd' : 'rev' : ''}"></div><footer class="Pf"><div class="seg">${[['day', '日'], ['week', '週'], ['weeks', NUM[cfg.weeks] + '週'], ['month', '月']].map(([v, n]) => `<button data-a="view" data-v="${v}" aria-pressed="${cfg.view === v}">${n}</button>`).join('')}</div>${wk ? '' : `${pet(.25)}${mood ? `<p class="hi" role="status">${talk(mood.t)}</p>` : ''}`}<button class="add" data-a="new" aria-label="新增">${ic('plus')}</button></footer></div>`;
  slide = 0; const g = $('.Pb'); if (time) { times(g, same ? y : -1); $('.Ts').dataset.v = 'day'; } else if (wk) cells(g); else grid(g);
  if (sheet?.live) reSheet(); pets(); N?.bars(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(), getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(), !night());
};
const strip = () => { const a = C.weekOf(date, cfg.first), l = shown(); return `<div class="strip">${Array.from({ length: 7 }, (_, i) => { const d = C.plus(a, i), n = l.filter(e => e.ds <= d && e.de >= d).length; return `<button data-a="go" data-d="${d}" class="${d === date ? 'on' : ''} ${d === today() ? 'now' : ''}"><small>${WD[C.wday(d)]}</small>${C.num(d)}<i>${'<u></u>'.repeat(Math.min(3, n))}</i></button>`; }).join('')}</div>`; };
const cells = box => {
  const a = C.weekOf(date, cfg.first), list = shown(), h = (box.clientHeight - 18) / 4, lh = txt()[3], max = Math.max(1, Math.floor((h - 29) / lh)); box.style.setProperty('--lh', lh + 'px');
  box.innerHTML = Array.from({ length: 7 }, (_, i) => { const d = C.plus(a, i), l = C.dayList(list, d), n = Math.min(max, l.length); return `<section class="cell ${d === today() ? 'now' : ''} ${C.wday(d) % 6 === 0 ? 'we' : ''}" data-a="pick" data-d="${d}"><h3>${C.num(d)}<small>${WD[C.wday(d)]}</small>${l.length > n ? `<u>還有 ${l.length - n} 件</u>` : ''}</h3>${l.slice(0, n).map(e => e.bar ? `<div class="Bq ${old(e)}${e.wait ? 'wait' : ''}" style="${ink(e)}" data-a="open" data-k="${esc(e.key)}">${imE(e)}${esc(nameOf(e))}</div>` : e.todo ? ev(e) : ev(e).replace('<i></i>', imE(e))).join('')}</section>`; }).join('') + `<section class="cell scene"><p class="say">${talk(mood ? mood.t : C.say(list, today(), now()))}</p>${pet(Math.min(.5, (h - 42) / 262))}<div class="desk"></div></section>`;
};
const leafView = () => `<div class="top"><h2>${sel === today() ? '今天' : C.full(sel)}</h2><button class="x" data-a="close" aria-label="關閉">×</button></div>${leaf()}`;
const strayNote = () => { if (!Ph || !home() || home().loc) return ''; let n = 0; try { n = Ph.strays().length; } catch { /* 讀不到就不提 */ } return n ? `<div class="note"><span>有 ${n} 件行程只存在這支手機，不會到 Google。</span><button class="ghost" data-a="rescue">搬過去</button></div>` : ''; };
const menuView = () => `<div class="top"><h2>要看哪些</h2><button class="x" data-a="close" aria-label="關閉">×</button></div>${strayNote()}${cals()}<div class="btns three"><button class="btn line" data-a="find">${ic('find')}搜尋</button><button class="btn line" data-a="again">${ic('again')}同步</button><button class="btn line" data-a="set">${ic('gear')}設定</button></div>`;
const go = (d, v) => { date = d; if (v) cfg.view = v; saveCfg(); shut(); paint(); pull(); };

// ---- 小卡 ----
const shut = () => { if (!pop) return; pop = null; $('#pop').hidden = true; };
const when = e => e.a ? e.ds === e.de ? C.full(e.ds) + '　整天' : `${C.full(e.ds)} 到 ${C.full(e.de)}` : e.ds === C.ymd(e.E) || (!e.over && !e.bar) ? `${C.full(e.ds)}　${C.hm(e.S)} – ${C.hm(e.E)}` : `${C.full(e.ds)} ${C.hm(e.S)} 到 ${C.full(C.ymd(e.E))} ${C.hm(e.E)}`;
const links = t => esc(t).replace(/https?:\/\/[^\s<>"'）」，。、]+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.length > 46 ? u.slice(0, 44) + '…' : u}</a>`);
const place2 = (box, at) => { box.hidden = false; box.style.cssText = ''; const r = at?.getBoundingClientRect?.() || { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 3, bottom: innerHeight / 3 }, W = box.offsetWidth, H = box.offsetHeight;
  box.style.left = Math.max(10, r.right + 10 + W < innerWidth ? r.right + 10 : r.left - W - 10 > 10 ? r.left - W - 10 : Math.min(r.left, innerWidth - W - 10)) + 'px'; box.style.top = Math.max(10, Math.min(r.top - 20, innerHeight - H - 10)) + 'px'; };
const popTask = (e, at) => { const box = $('#pop'), l = db.todo.lists.find(l => l.id === e.c); box.innerHTML = `<div class="top">${canEdit(e) ? rb('edit', 'pen', '修改') + rb('del', 'bin', '刪除') : ''}${rb('shut', 'x', '關閉')}</div><h2 style="${ink(e)}"><i></i>${esc(nameOf(e))}</h2><p class="soft" style="margin:3px 0 0 28px">${e.done ? '做完了' : e.due ? C.full(e.due) + (e.late ? '　已經過了' : '') : '沒有日期'}</p>${e.d ? `<div class="ln">${ic('text')}<p class="long">${links(e.d)}</p></div>` : ''}<div class="ln">${ic('list')}<p>${esc(l?.n || '待辦')}</p></div><div class="btns"><button class="btn ${e.done ? 'line' : ''}" data-a="tick" data-k="${esc(e.key)}">${e.done ? '還沒做完' : '做完了'}</button></div>`; place2(box, at); };
let popAt = null, popIs = ''; const popSum = e => JSON.stringify([e.t, e.l, e.d, e.s, e.e, e.c, e.done, e.due]);
const rePop = () => { if (!pop) return; const e = byKey(pop); if (e && popSum(e) !== popIs) openPop(pop, popAt); };
const openPop = (key, at) => { if (sheet?.live) close();
  const e = byKey(key); if (!e) return; pop = key; popAt = at; popIs = popSum(e); if (e.todo) return popTask(e, at); const c = calOf(e.c), w = canEdit(e), me = e.g?.find(g => g.me), box = $('#pop');
  const place = e.l && (/^https?:/.test(e.l) ? links(e.l) : `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.l)}" target="_blank" rel="noopener noreferrer">${esc(e.l)}</a>`), d = C.words(e.d);
  const bell = e.m ? e.m.length ? e.m.map(n => C.remind(n, e.a)).join('、') : '' : !e.a && c?.m.length ? c.m.map(n => C.remind(n)).join('、') : '';
  const ln = (i, h) => h ? `<div class="ln">${ic(i)}<p>${h}</p></div>` : '';
  box.innerHTML = `<div class="top">${w ? rb('edit', 'pen', '修改') + rb('del', 'bin', '刪除') : ''}${e.h ? `<a class="round" href="${esc(/^https:\/\/www\.google\.com\/calendar\//.test(e.h) ? e.h : 'https://calendar.google.com/')}" target="_blank" rel="noopener noreferrer" title="在 Google 日曆打開" aria-label="在 Google 日曆打開">${ic('out')}</a>` : ''}${rb('shut', 'x', '關閉')}</div><h2 style="${ink(e)}"><i></i>${esc(nameOf(e))}</h2><p class="soft" style="margin:3px 0 0 28px">${when(e)}</p>${ln('loop', e.r ? '<span id="rule">重複的行程</span>' : '')}${ln('pin', place)}${e.u ? ln('cam', `<a href="${esc(/^https:\/\//.test(e.u) ? e.u : '')}" target="_blank" rel="noopener noreferrer">加入視訊會議</a>`) : ''}${d ? `<div class="ln">${ic('text')}<p class="long">${links(d)}</p></div>` : ''}${ln('bell', bell)}${ln('who', e.g ? e.g.map(g => `${esc(g.n)}${{ accepted: '（參加）', declined: '（不參加）', tentative: '（不一定）' }[g.s] || ''}`).join('\n') : '')}${ln('book', c ? esc(calName(c)) : '')}${me && !me.o && w ? `<div class="pick" style="margin-top:14px">${[['accepted', '參加'], ['tentative', '不一定'], ['declined', '不參加']].map(([s, n]) => `<button data-a="rsvp" data-s="${s}" aria-pressed="${me.s === s}">${n}</button>`).join('')}</div>` : ''}${e.wait ? '<p class="soft small" style="margin-top:10px">正在存到 Google…</p>' : ''}`;
  place2(box, at);
  if (e.r) rule(e).then(o => { if (pop === key && $('#rule')) $('#rule').textContent = C.ruleText(o, e.ds); }).catch(() => {});
};
const rules = new Map(), rule = async e => { const k = e.c + e.r; if (!rules.has(k)) rules.set(k, C.ruleRead((await call({ a: 'get', c: e.c, id: e.r })).rr)); return rules.get(k); };

// ---- 問一句 ----
let asking = null;
const ask = (title, text, btns) => new Promise(ok => { asking = ok; const e = $('#shade'); e.hidden = false; e.dataset.ask = 1; const was = sheet; sheet = { ask: 1 }; e.innerHTML = `<div class="sheet slim" role="dialog" aria-modal="true"><div class="top"><h2>${esc(title)}</h2></div><p>${esc(text)}</p><div class="btns ${btns.length > 2 ? 'col' : ''}">${btns.map(([n, v, c]) => `<button class="btn ${c || ''}" data-a="answer" data-v="${v}">${n}</button>`).join('')}</div></div>`; $('.btn:not(.line)', e)?.focus(); void was; });
/** 改或刪之前該問的：共用日曆、重複的範圍、要不要通知來賓。回傳 null 是取消。 */
const before = async (e, verb, { onlyAll = false, noOne = false, to } = {}) => {
  const c = calOf(e.c), team = [c, to && calOf(to)].find(x => x && shared(x)), warn = team ? `「${team.n}」是大家一起用的日曆，改了每個人都會看到。` : ''; let scope = '', n = false;
  if (e.r) {
    const o = [...(onlyAll || noOne ? [] : [['只有這一次', 'one']]), ...(onlyAll ? [] : [['這一次和以後的', 'next', 'line']]), ['全部', 'all', 'line'], ['取消', '', 'line']];
    scope = await ask(`${verb}重複的行程`, `${warn}「${nameOf(e)}」要${verb}哪些？${onlyAll ? '換日曆要整個系列一起換。' : ''}`, o); if (!scope) return null;
  } else if (team) { if (!await ask(`要${verb}嗎？`, `${warn}要${verb}「${nameOf(e)}」嗎？`, [['取消', '', 'line'], ['確定' + verb, '1', verb === '刪除' ? 'red' : '']])) return null; }
  if (e.g?.some(g => !g.me)) { const a = await ask('要通知來賓嗎？', `這個行程邀請了 ${e.g.length} 個人。`, [['寄通知給大家', 'y'], ['不通知', 'n', 'line'], ['取消', '', 'line']]); if (!a) return null; n = a === 'y'; }
  return { scope, n };
};

// ---- 新增、修改 ----
const blank = (d = sel, at = null, end = null) => {
  const t = new Date(), h = d === today() ? Math.min(23, t.getHours() + 1) : 9, S = at ?? C.ms(d) + h * C.HOUR, E = end ?? S + cfg.len * C.MIN, c = home()?.id;
  return { key: '', t: '', a: false, s: C.ymd(S), st: C.hm0(S), e: C.ymd(E), et: C.hm0(E), rr: null, m: null, c, k: '', l: '', d: '' };
};
const blankT = d => ({ todo: 1, key: '', t: '', due: d || '', c: db.todo.lists.some(l => l.id === cfg.tlast) ? cfg.tlast : db.todo.lists[0]?.id, d: '' });
const fromT = e => ({ todo: 1, key: e.key, old: { ...e }, t: e.t, due: e.due || '', c: e.c, d: e.d || '' });
const from = e => ({ key: e.key, old: C.strip(e), t: e.t, a: !!e.a, s: e.ds, st: e.a ? '09:00' : C.hm0(e.S), e: e.a ? e.de : C.ymd(e.E), et: e.a ? '10:00' : C.hm0(e.E), rr: e.r ? undefined : null, m: e.m ? [...e.m] : null, c: e.c, k: e.k || '', l: e.l || '', d: C.words(e.d) });
let F = null;
const edit = f => { shut(); F = f; openSheet(formView); const t = $('#f-t'); if (!f.key) t.focus(); if (f.rr === undefined) { const e = f.old; rule(e).then(r => { if (F !== f) return; f.rr = f.rr0 = r; fresh(); }).catch(() => { if (F === f) { f.rrBad = true; fresh(); } }); } };
const MINS = [0, 5, 10, 30, 60, 1440, 2880, 10080], DAYM = [240, 960, 2400, 9600];
const kind = f => f.key ? '' : `<div class="seg kind"><button data-a="kind" data-v="" aria-pressed="${!f.todo}">行程</button><button data-a="kind" data-v="1" aria-pressed="${!!f.todo}">待辦</button></div>`;
const noTask = () => `<div class="top"><h2>新增</h2>${kind(F)}<button class="x" data-a="close" aria-label="關閉">×</button></div><h3>先接上 Google Tasks</h3>${Ph ? taskLink() : TASKOFF}`;
const taskView = () => { const f = F; if (!f.key && db.todo.off) return noTask(); f.c ||= db.todo.lists[0]?.id; return `<div class="top"><h2>${f.key ? '修改待辦' : '新增'}</h2>${kind(f)}<button class="x" data-a="close" aria-label="關閉">×</button></div><input type="text" id="f-t" data-f="t" class="wide name" placeholder="要做什麼？" aria-label="標題" value="${esc(f.t)}" autocomplete="off" maxlength="1000"><div id="hint"></div>
<div class="f first"><span class="lb">日期</span><div class="grow"><input type="date" data-f="due" value="${f.due}" aria-label="日期"><span class="pick">${[['', '有空再做'], [today(), '今天'], [C.plus(today(), 1), '明天']].map(([d, n]) => `<button data-a="due" data-d="${d}" aria-pressed="${f.due === d}">${n}</button>`).join('')}</span></div></div>
<div class="f"><label for="f-c">清單</label><div class="grow"><select id="f-c" data-f="c" class="wide">${db.todo.lists.map(l => `<option value="${esc(l.id)}" ${l.id === f.c ? 'selected' : ''}>${esc(l.n)}</option>`).join('')}</select></div></div>
<div class="f up"><label for="f-d" style="padding-top:9px">備註</label><div class="grow"><textarea id="f-d" data-f="d">${esc(f.d)}</textarea></div></div><p class="soft small">會存進 Google Tasks。Google Tasks 只記日期，沒有幾點。</p>
<p class="err" id="f-err"></p><div class="btns">${f.key ? '<button class="btn red" data-a="del2">刪除</button><span class="grow"></span>' : ''}<button class="btn line" data-a="close">取消</button><button class="btn" data-a="save">儲存</button></div>`; };
const saveTask = () => {
  const f = F, t = f.t.trim(); if (!t) { $('#f-err').textContent = '要寫一下是什麼事。'; return; } if (!f.c) return; f.t = t;
  if (!f.key) { const id = C.newId(); cfg.tlast = f.c; saveCfg(); close(); send({ a: 'tadd', c: f.c, id, v: { t, due: f.due, d: f.d } }, { id, c: f.c, t, due: f.due, d: f.d }, { name: t, form: f }); return toast(f.due ? `記好了：${C.full(f.due)}` : '記好了，放在「有空再做」。'); }
  const v = {}, o = f.old; if (t !== o.t) v.t = t; if (f.d !== (o.d || '')) v.d = f.d; if (f.due !== (o.due || '')) v.due = f.due; const to = f.c !== o.c ? f.c : undefined; close(); if (!Object.keys(v).length && !to) return; send({ a: 'tedit', c: o.c, id: o.id, v, ...(to && { to }) }, { ...v, ...(to && { c: to }) }, { name: t, form: f });
};
const formView = () => {
  if (F.todo) return taskView();
  const f = F, c = calOf(f.c), list = [...C.ruleList(f.s)], names = { '': '不重複', WORK: '每個上班日（一到五）' }, hitR = f.rr === undefined ? null : list.find(([k, r]) => k !== 'X' && C.ruleSame(r, f.rr, f.s)), custom = f.rr && (f.cus || !hitR), ms = [...new Set([...(f.a ? DAYM : MINS), ...(f.m || [])])].sort((a, b) => a - b);
  const own = f.k ? C.OWN[f.k] : '';
  return `<div class="top"><h2>${f.key ? '修改行程' : '新增'}</h2>${kind(f)}<button class="x" data-a="close" aria-label="關閉">×</button></div>
<input type="text" id="f-t" data-f="t" class="wide name" placeholder="要做什麼？" aria-label="標題" value="${esc(f.t)}" autocomplete="off" maxlength="1000"><div id="hint"></div>
<div class="f first"><span class="lb">整天</span><button role="switch" aria-checked="${f.a}" data-a="allday" aria-label="整天"><span class="sw"></span></button></div>
<div class="f"><span class="lb">開始</span><div class="grow"><input type="date" data-f="s" value="${f.s}" aria-label="開始日期" required>${f.a ? '' : `<input type="time" data-f="st" value="${f.st}" aria-label="開始時間" required>`}<span class="soft">星期${WD[C.wday(f.s)]}</span></div></div>
<div class="f"><span class="lb">結束</span><div class="grow"><input type="date" data-f="e" value="${f.e}" aria-label="結束日期" required>${f.a ? '' : `<input type="time" data-f="et" value="${f.et}" aria-label="結束時間" required>`}<span class="soft" id="f-len">${lenText(f)}</span></div></div>
<div class="f"><label for="f-rr">重複</label><div class="grow">${f.rr === undefined ? `<span class="soft">${f.rrBad ? '讀不到重複方式，其他欄位照樣可以改' : '正在讀取…'}</span>` : `<select id="f-rr" data-f="rr">${list.map(([k, r]) => `<option value="${k}" ${!custom && hitR?.[0] === k ? 'selected' : ''}>${names[k] ?? C.ruleText(r, f.s)}</option>`).join('')}<option value="X" ${custom ? 'selected' : ''}>${custom && f.rr.odd ? '維持原本的方式' : '自訂…'}</option></select>`}</div></div>${custom && !f.rr.odd ? customView(f) : ''}
<div class="f up"><span class="lb">提醒</span><div class="grow pick"><button data-a="bell" data-m="auto" aria-pressed="${!f.m}">照日曆預設${!f.a && c?.m.length ? `（${c.m.map(n => C.remind(n)).join('、')}）` : ''}</button><button data-a="bell" data-m="none" aria-pressed="${!!f.m && !f.m.length}">不提醒</button>${ms.map(n => `<button data-a="bell" data-m="${n}" aria-pressed="${!!f.m?.includes(n)}">${C.remind(n, f.a)}</button>`).join('')}</div></div>
<div class="f"><label for="f-c">日曆</label><div class="grow"><select id="f-c" data-f="c" class="wide">${kept().filter(q => q.w || q.id === f.c).map(q => `<option value="${esc(q.id)}" ${q.id === f.c ? 'selected' : ''}>${esc(calName(q))}</option>`).join('')}</select></div></div>
<div class="f"><span class="lb">顏色</span><div class="inks"><button data-a="own" data-k="" style="--k:${inkOf(inks[f.c])}" aria-pressed="${!f.k}" title="和日曆一樣" aria-label="和日曆一樣">${ic('ok')}</button>${Object.entries(C.PICK).map(([n, k]) => `<button data-a="own" data-k="${k}" style="--k:${inkOf(n)}" aria-pressed="${own === n}" title="${C.INK[n][0]}" aria-label="${C.INK[n][0]}">${ic('ok')}</button>`).join('')}</div></div>
<div class="f"><label for="f-l">地點</label><div class="grow"><input type="text" id="f-l" data-f="l" class="wide" value="${esc(f.l)}" autocomplete="off"></div></div>
<div class="f up"><label for="f-d" style="padding-top:9px">備註</label><div class="grow"><textarea id="f-d" data-f="d">${esc(f.d)}</textarea></div></div>
<p class="err" id="f-err"></p><div class="btns">${f.key ? '<button class="btn red" data-a="del2">刪除</button><span class="grow"></span>' : ''}<button class="btn line" data-a="close">取消</button><button class="btn" data-a="save">儲存</button></div>`;
};
const customView = f => { const r = f.rr, d = f.s; return `<div class="f"><span class="lb"></span><div class="grow">每 <input type="number" min="1" max="99" data-f="ri" value="${r.i}" style="width:76px" aria-label="間隔"> <select data-f="rf" aria-label="單位">${[['DAILY', '天'], ['WEEKLY', '週'], ['MONTHLY', '個月'], ['YEARLY', '年']].map(([k, n]) => `<option value="${k}" ${r.f === k ? 'selected' : ''}>${n}</option>`).join('')}</select>${r.f === 'MONTHLY' ? `<select data-f="rm" aria-label="每月哪一天"><option value="d" ${r.by.length ? '' : 'selected'}>${C.num(d)} 日</option><option value="n" ${r.by.length ? 'selected' : ''}>${C.ruleText({ f: 'MONTHLY', i: 1, by: [C.nthCode(d)], n: 0, u: '' }, d).slice(2)}</option></select>` : ''}</div></div>${r.f === 'WEEKLY' ? `<div class="f"><span class="lb"></span><div class="pick day">${C.CODE.map((c, i) => `<button data-a="rday" data-c="${c}" aria-pressed="${(r.by.length ? r.by : [C.CODE[C.wday(d)]]).includes(c)}">${WD[i]}</button>`).join('')}</div></div>` : ''}<div class="f"><span class="lb">到何時</span><div class="grow"><select data-f="ru" aria-label="結束方式"><option value="">一直重複</option><option value="u" ${r.u ? 'selected' : ''}>到某一天</option><option value="n" ${r.n ? 'selected' : ''}>滿幾次</option></select>${r.u ? `<input type="date" data-f="rud" value="${r.u}" aria-label="最後一天">` : ''}${r.n ? `<input type="number" min="1" max="500" data-f="rn" value="${r.n}" style="width:90px" aria-label="次數"> 次` : ''}</div></div>`; };
const lenText = f => { if (f.a) { const n = C.gap(f.s, f.e) + 1; return n > 1 ? `共 ${n} 天` : ''; } const m = Math.round((C.ms(f.e) - C.ms(f.s)) / C.MIN) + mins(f.et) - mins(f.st); return m <= 0 ? '' : m < 60 ? `${m} 分鐘` : m < 1440 ? `${+(m / 60).toFixed(2)} 小時` : ''; };
const mins = t => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
const fresh = () => { if (!F || !$('.sheet')) return; const s = $('.sheet'), y = s.scrollTop, id = document.activeElement?.id || '', fld = document.activeElement?.dataset?.f; s.innerHTML = formView(); s.scrollTop = y; (id && $('#' + id) || fld && $(`[data-f=${fld}]`))?.focus({ preventScroll: true }); hint(); };
const hint = () => { const h = $('#hint'); if (!h) return; const r = F.key || F.said === F.t ? null : When.read(F.t, now()); F.hint = r; h.innerHTML = r ? `<div class="hint"><span>${r.bare && !F.todo ? '' : C.full(C.ymd(r.at)) + ' '}${r.day || F.todo ? '' : C.hm(r.at) + (r.end ? ` – ${C.hm(r.end)}` : '')}「${esc(r.t)}」</span><button class="btn" data-a="said">照這樣填</button></div>` : ''; };
const toEnd = (f, was) => { const d = C.ms(was.e) + mins(was.et) * C.MIN - C.ms(was.s) - mins(was.st) * C.MIN; if (f.a) f.e = C.plus(f.s, Math.max(0, C.gap(was.s, was.e))); else { const E = C.ms(f.s) + mins(f.st) * C.MIN + Math.max(0, d); f.e = C.ymd(E); f.et = C.hm0(E); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const save = async () => {
  if (F.todo) return saveTask();
  const f = F, err = t => { $('#f-err').textContent = t; $('#f-err').scrollIntoView({ block: 'nearest' }); };
  f.t = f.t.trim(); const day = /^\d{4}-\d\d-\d\d$/;
  if (!day.test(f.s) || !day.test(f.e) || (!f.a && (!f.st || !f.et))) return err('日期或時間還沒填完整。');
  if (f.a ? f.e < f.s : f.e + f.et <= f.s + f.st) return err('結束要比開始晚。');
  if (!f.c) return err('目前沒有可以新增的日曆。');
  if (f.m?.length > 5) return err('Google 最多只能設 5 個提醒。');
  if (f.rr?.u && f.rr.u < f.s) return err('重複的最後一天要在開始日期之後。');
  const s = f.a ? f.s : `${f.s}T${f.st}`, e = f.a ? C.plus(f.e, 1) : `${f.e}T${f.et}`, rr = C.ruleMake(f.rr && !f.rr.odd ? f.rr : null, f.a), iso = t => f.a ? t : new Date(t).toISOString();
  const view = { t: f.t, l: f.l.trim(), d: f.d, k: f.k, a: f.a ? 1 : 0, s: iso(s), e: iso(e), m: f.m || undefined };
  if (!f.key) {
    if (shared(calOf(f.c)) && !await ask('要加進去嗎？', `「${calOf(f.c).n}」是大家一起用的日曆，加了每個人都會看到。`, [['取消', '', 'line'], ['確定新增', '1']])) return edit(f);
    const v = { t: f.t, s, e, ...(f.l.trim() && { l: f.l.trim() }), ...(f.d.trim() && { d: f.d }), ...(f.k && { k: f.k }), ...(f.m && { m: f.m }), ...(rr.length && { rr }) }, id = C.newId();
    close(); sel = f.s; if (offs().has(f.c)) { cfg.off = cfg.off.filter(x => x !== f.c); saveCfg(); }
    send({ a: 'add', c: f.c, id, v }, { ...view, id, c: f.c }, { name: f.t || '沒有標題', form: f }); toast(`記好了：${C.full(f.s)}${f.a ? '' : ' ' + C.hm(C.ms(f.s) + mins(f.st) * C.MIN)}`); pull(); return;
  }
  const o = byKey(f.key) || C.ready(f.old), w = from(C.ready(f.old)), v = {};
  if (f.t !== f.old.t) v.t = f.t; if (f.l.trim() !== w.l.trim()) v.l = f.l.trim(); if (f.d !== w.d) v.d = f.d; if (f.k !== w.k) v.k = f.k; if (!same(f.m, w.m)) v.m = f.m;
  if (f.a !== w.a || f.s !== w.s || f.e !== w.e || (!f.a && (f.st !== w.st || f.et !== w.et))) { v.s = s; v.e = e; }
  const moved = f.c !== f.old.c, newRule = f.rr !== undefined && !f.rr?.odd && !(f.old.r ? C.ruleSame(f.rr, f.rr0, w.s) && C.ruleSame(f.rr, f.rr0, f.s) : !f.rr); if (newRule) v.rr = rr;
  if (!Object.keys(v).length && !moved) return close();
  const r = await before(o, '修改', { onlyAll: moved, noOne: newRule, to: moved ? f.c : '' }); if (!r) return edit(f);
  close(); if (moved && offs().has(f.c)) { cfg.off = cfg.off.filter(x => x !== f.c); saveCfg(); }
  change(o, v, { ...view, c: f.c }, { ...r, to: moved ? f.c : undefined }, f);
};
/** 送出修改。view 是畫面上先顯示的樣子。 */
const change = (e, v, view, { scope, n, to }, form, done) => {
  rules.delete(e.c + e.r); const sv = { ...view }; if (!v.s) { delete sv.s; delete sv.e; delete sv.a; } for (const k of ['t', 'l', 'd', 'k', 'm']) if (!(k in v)) delete sv[k];
  send({ a: 'edit', c: e.c, id: e.id, ...(e.r && { r: e.r, scope }), v, ...(to && { to }), n }, sv, { S: e.S, name: nameOf(e), form, done });
};
const remove = async e => { shut(); if (e.todo) { F = null; close(); return send({ a: 'tdel', c: e.c, id: e.id }, null, { name: nameOf(e) }); } const r = await before(e, '刪除'); if (!r) { if (F) close(); return; } F = null; close(); send({ a: 'del', c: e.c, id: e.id, ...(e.r && { r: e.r, scope: r.scope }), n: r.n }, null, { S: e.S, name: nameOf(e) }); };
/** 拖到別的時間。 */
const shift = async (e, S, E) => {
  if (e.todo) { const old = e.due || ''; send({ a: 'tedit', c: e.c, id: e.id, v: { due: S } }, { due: S }, { name: nameOf(e) }); return toast(`移到 ${C.full(S)}`, ['復原', () => send({ a: 'tedit', c: e.c, id: e.id, v: { due: old } }, { due: old }, { name: nameOf(e) })]); }
  const loc = t => `${C.ymd(t)}T${C.hm0(t)}`, r = await before(e, '修改'); if (!r) { close(); return paint(); } close();
  const a = e.a, v = a ? { s: S, e: E } : { s: loc(S), e: loc(E) }, view = a ? { s: S, e: E, a: 1 } : { s: new Date(S).toISOString(), e: new Date(E).toISOString(), a: 0 };
  const back = () => { const q = every().find(x => x.id === e.id && x.c === e.c); if (q) change(q, a ? { s: e.s, e: e.e } : { s: loc(e.S), e: loc(e.E) }, { s: e.s, e: e.e, a: a ? 1 : 0 }, { scope: e.r ? 'one' : '', n: r.n }); };
  change(e, v, view, r, null); toast(`移到 ${C.full(a ? S : C.ymd(S))}${a ? '' : ' ' + C.hm(S)}`, !e.r || r.scope === 'one' ? ['復原', back] : null);
};

// ---- 搜尋 ----
let Q = { q: '', l: null, t: 0 };
const findView = () => `<div class="top"><h2>搜尋</h2><button class="x" data-a="close" aria-label="關閉">×</button></div><input type="search" id="q" class="wide" placeholder="標題、地點或備註" aria-label="搜尋行程" value="${esc(Q.q)}" autocomplete="off"><div id="res" style="margin-top:12px"></div>`;
const res = () => { const b = $('#res'); if (!b) return; const q = Q.q.trim().toLowerCase(); if (!q) { b.innerHTML = '<p class="soft">前後一年的行程都找得到。</p>'; return; } const m = new Map(every().filter(e => (e.todo || !isGone(calOf(e.c) || {})) && `${e.t} ${e.l || ''} ${C.words(e.d)}`.toLowerCase().includes(q)).map(e => [e.key, e])); for (const e of Q.l || []) if (!m.has(e.key)) m.set(e.key, e); const t = now(), l = [...m.values()].sort(C.order), a = l.filter(e => e.E >= t), z = l.filter(e => e.E < t).reverse(), row = e => `<button class="res" style="${ink(e)}" data-a="hit" data-k="${esc(e.key)}"><s>${e.ds.slice(0, 4) === today().slice(0, 4) ? '' : e.ds.slice(0, 4) + '/'}${C.md(e.ds)}（${WD[C.wday(e.ds)]}）</s><span>${esc(nameOf(e))}<small>${e.a ? '整天' : C.hm(e.S)}・${esc(calOf(e.c)?.n || '')}${e.l ? '・' + esc(e.l) : ''}</small></span></button>`; for (const e of l) found.set(e.key, e); b.innerHTML = (a.length ? `<h3>接下來</h3>${a.slice(0, 80).map(row).join('')}` : '') + (z.length ? `<h3>過去的</h3>${z.slice(0, 80).map(row).join('')}` : '') + (Q.l === null ? '<p class="soft" style="padding:10px 0">正在 Google 裡找…</p>' : !l.length ? '<p class="soft" style="padding:10px 0">找不到符合的行程。</p>' : ''); };
const seek = () => { clearTimeout(Q.t); Q.l = null; res(); const q = Q.q.trim(); if (!q) return; Q.t = setTimeout(async () => { try { const r = await call({ a: 'find', q, from: new Date(now() - 366 * C.DAY).toISOString(), to: new Date(now() + 366 * C.DAY).toISOString() }); if (Q.q.trim() === q) { Q.l = r.events.filter(e => !isGone(calOf(e.c) || {})).map(C.ready); res(); } } catch { Q.l = []; res(); } }, 500); };

// ---- 設定 ----
let keys = null, made = '', checks = null;
const seg = (a, v, l) => `<div class="seg">${l.map(([k, n]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${String(v) === String(k)}">${n}</button>`).join('')}</div>`;
const ago = t => !t ? '還沒用過' : now() - t < 2 * C.HOUR ? '剛剛用過' : C.gap(C.ymd(t), today()) === 0 ? '今天用過' : `${C.gap(C.ymd(t), today())} 天前用過`;
const TASKOFF = '<p class="soft">還沒開啟。到 Apps Script 換成新版程式，按「服務」加入 Google Tasks API，執行 update，再到「管理部署作業」發布新版本。完成後按「同步」，就能在手帳裡看到、新增 Google Tasks。</p>';
const setView = () => `<div class="top"><h2>設定</h2><button class="x" data-a="close" aria-label="關閉">×</button></div><h3>畫面</h3>
<div class="set"><span>亮度</span>${seg('theme', cfg.theme, [['auto', '自動'], ['day', '白天'], ['night', '夜燈']])}</div><div class="set"><span>行程的字</span>${seg('txt', cfg.txt, [[0, '小'], [1, '中'], [2, '大']])}</div><div class="set ${small() ? 'tall' : ''}"><span>一次看幾週</span>${seg('weeks', cfg.weeks, [2, 3, 4, 5, 6].map(n => [n, n + ' 週']))}</div><div class="set"><span>一週從哪天開始</span>${seg('first', cfg.first, [[0, '星期日'], [1, '星期一']])}</div><div class="set ${small() ? 'tall' : ''}"><span>新行程多長</span>${seg('len', cfg.len, [[30, '30 分'], [60, '1 小時'], [90, '1.5 小時']])}</div><div class="set tall"><span>新行程放在</span><div><select class="wide" id="s-cal" aria-label="新行程放在">${kept().filter(c => c.w).map(c => `<option value="${esc(calKey(c))}" ${c === home() ? 'selected' : ''}>${esc(calName(c))}</option>`).join('')}</select></div></div>
${Ph ? phoneSet() : ''}${!Ph && canBell() ? `<h3>提醒</h3><button class="set" role="switch" aria-checked="${cfg.bell && Notification.permission === 'granted'}" data-a="bellset"><span>這台電腦要跳提醒<br><small class="soft">${Notification.permission === 'denied' ? '瀏覽器擋住了通知，請到網址列左邊的網站設定改成允許' : '照每個行程設定的時間。栗子要開著（可以縮小）才會跳'}</small></span><span class="sw"></span></button>${cfg.bell && Notification.permission === 'granted' ? '<div class="set"><span>看看通知長什麼樣子</span><button class="btn line" data-a="belltry">試一則</button></div>' : ''}` : ''}
${db.cals.some(isGone) ? `<h3>從清單移除的日曆</h3>${db.cals.filter(isGone).map(c => `<div class="set"><span>${esc(calName(c))}</span><button class="btn line" data-a="regain" data-c="${esc(c.id)}">加回來</button></div>`).join('')}` : ''}
<h3>待辦</h3>${Ph ? taskLink() : db.todo.off ? TASKOFF : `<div class="set first"><span>Google Tasks 已經接上<br><small class="soft">${db.todo.lists.length} 個清單，${db.todo.items.length} 件還沒做完</small></span></div>`}${Ph ? '' : `
<h3>裝置和密碼</h3><p class="soft small">每台裝置用自己的密碼。掉了或換機時，在這裡單獨停用就好。</p>${keys ? keys.l.map(k => `<div class="set"><span>${esc(k.n)}${k.id === keys.me ? '（這一台）' : ''}<br><small class="soft">${C.md(C.ymd(k.at))} 建立・${ago(k.seen)}</small></span>${k.id === keys.me ? '' : `<button class="btn line" data-a="offkey" data-i="${esc(k.id)}">停用</button>`}</div>`).join('') : '<p class="soft" style="padding:10px 0">正在讀取…</p>'}${made ? `<div class="set"><div><p>新密碼只會顯示這一次：</p><p class="code">${esc(made)}</p></div></div><div class="set"><span>要用在手機的待辦<br><small class="soft">傳給自己，貼到手機後就刪掉，不要給別人</small></span><button class="btn line" data-a="copykey">複製網址和密碼</button></div>` : '<div class="set"><span>要在另一台裝置使用</span><button class="btn line" data-a="newkey">產生一組密碼</button></div>'}
<h3>連線</h3><div class="set"><span>${db.seen ? `上次更新 ${C.md(C.ymd(db.seen))} ${C.hm(db.seen)}` : '還沒更新過'}<br><small class="soft">檢查只會用「栗子測試」日曆，做完會清掉</small></span><button class="btn line" data-a="check">檢查連線</button></div>${checks ? `<p style="padding-bottom:8px">${checks === 1 ? '正在檢查，大約要 20 秒…' : typeof checks === 'string' ? `<span class="red">${esc(checks)}</span>` : checks.map(c => `${c[1] ? '✓' : '✗'} ${esc(c[0])}${c[1] ? '' : `<span class="red">（${esc(c[2])}）</span>`}`).join('<br>')}</p>` : ''}<div class="set"><span>這台不再使用<br><small class="soft">清掉這台的網址、密碼和行程，Google 日曆不受影響</small></span><button class="btn red" data-a="forget">登出</button></div>`}`;
const bellOn = () => cfg.bell && N.notifyOn();
const phoneSet = () => `<h3>提醒</h3><button class="set" role="switch" aria-checked="${bellOn()}" data-a="bellset"><span>由栗子提醒我<br><small class="soft">照每個行程設定的時間，App 關著也會叫你。打開後請關掉 Google 日曆的通知，才不會重複</small></span><span class="sw"></span></button>${bellOn() ? '<div class="set"><span>看看提醒長什麼樣子</span><button class="btn line" data-a="belltry">試一則</button></div>' : ''}<div class="set tall"><span>新行程預設提醒</span><div class="pick">${[[0, '準時'], [10, '10 分鐘前'], [30, '30 分鐘前'], [60, '1 小時前'], [1440, '1 天前']].map(([n, t]) => `<button data-a="dm" data-m="${n}" aria-pressed="${cfg.dm.includes(n)}">${t}</button>`).join('')}</div></div><h3>主畫面小工具</h3><div class="set tall"><span>點一種就放到主畫面<br><small class="soft">也可以長按主畫面自己找「栗子行事曆」</small></span><div class="pick">${[['book', '一週手帳 4×4'], ['month', '月曆 4×4'], ['next', '接下來 4×2']].map(([k, t]) => `<button data-a="pin" data-k="${k}">${t}</button>`).join('')}</div></div><div class="set"><span>小工具底色</span>${seg('wbg', cfg.wbg, [['wood', '木屑窩'], ['clear', '透明']])}</div>`;
const taskLink = () => cfg.key ? `<div class="set first"><span>${db.todo.off ? '已經連線，但 Apps Script 還沒加入 Google Tasks API' : `Google Tasks 已經接上<br><small class="soft">${db.todo.lists.length} 個清單，${db.todo.items.length} 件還沒做完</small>`}</span><button class="btn line" data-a="unlink">中斷</button></div>` : `<p class="soft small">到電腦版的「設定」按「產生一組密碼」，再按「複製網址和密碼」傳給自己，整段貼在第一格就好。只有待辦會用到，行程不用。</p><input type="text" inputmode="url" autocapitalize="off" id="h-u" class="wide" placeholder="Apps Script 網址" aria-label="Apps Script 網址" autocomplete="off" style="margin-top:8px"><input type="text" id="h-k" class="wide" placeholder="密碼 xxxx-xxxx-xxxx-xxxx" aria-label="密碼" autocomplete="off" autocapitalize="off" style="margin-top:8px"><p class="err" id="h-e"></p><div class="btns"><button class="btn" data-a="link">接上待辦</button></div>`;
const calView = () => { const c = calOf(sheet.c); return `<div class="top"><h2>${esc(c.n)}</h2><button class="x" data-a="close" aria-label="關閉">×</button></div><div class="inks" style="padding:6px 4px 16px">${Object.entries(C.INK).map(([n, v]) => `<button data-a="ink" data-k="${n}" style="--k:${inkOf(n)}" aria-pressed="${inks[c.id] === n}" title="${v[0]}" aria-label="${v[0]}">${ic('ok')}</button>`).join('')}</div><h3>圖示</h3><div class="marks" style="--k:${inkOf(inks[c.id])}">${Object.entries(MARKS).map(([n, t]) => `<button data-a="mark" data-k="${n}" aria-pressed="${markOf(c) === n}" title="${t}" aria-label="${t}">${pic(n)}</button>`).join('')}</div>${c.w ? `<button class="set" role="switch" aria-checked="${shared(c)}" data-a="askcal"><span>改之前先問我<br><small class="soft">適合和別人共用的日曆</small></span><span class="sw"></span></button>` : '<p class="soft">這本日曆只能看，不能改。</p>'}<button class="set" data-a="only"><span>只看這一本</span></button>${kept().length > 1 ? `<button class="set" data-a="gone"><span>從清單移除<br><small class="soft">手帳裡不再顯示這本和它的行程。Google 日曆不會刪，之後可以在設定加回來</small></span></button>` : ''}`; };
const prefs = async f => { const old = JSON.stringify(db.prefs); f(db.prefs); tints(); paint(); reSheet(); try { await call({ a: 'prefs', prefs: db.prefs }); ver++; saveData(); } catch { db.prefs = JSON.parse(old); tints(); paint(); reSheet(); toast('設定沒有存進去，等一下再試。'); } };

const openSheet = (view, more = {}) => { shut(); sheet = { view, ...more }; const e = $('#shade'); e.hidden = false; delete e.dataset.ask; e.innerHTML = `<div class="sheet ${more.slim ? 'slim' : ''}" role="dialog" aria-modal="true">${view()}</div>`; };
const reSheet = () => { if (sheet?.view && $('.sheet')) { const s = $('.sheet'), y = s.scrollTop; s.innerHTML = sheet.view(); s.scrollTop = y; } };
const close = () => { sheet = null; F = null; made = ''; const e = $('#shade'); e.hidden = true; e.innerHTML = ''; if (asking) { const a = asking; asking = null; a(''); } };
let toastT = 0; const toast = (t, btn, long = 6000) => { const e = $('#toast'); $('.hi')?.remove(); e.innerHTML = `<span>${esc(t)}</span>${btn ? `<button>${esc(btn[0])}</button>` : ''}`; if (btn) $('button', e).onclick = () => { e.classList.remove('on'); btn[1](); }; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), btn ? Math.max(long, 8000) : small() ? Math.min(long, 3200) : long); };

// ---- 第一次連線 ----
const hello = () => { close(); shut(); theme(); if (Ph) { $('#view').innerHTML = `<div class="hello"><div class="kuri big"><p class="say">我是栗子。讓我看手機裡的 <em>Google 日曆</em>，我會好好抄在手帳裡。</p>${pet(.8)}</div><p class="soft" style="margin:12px 0 18px">行程直接存在手機的日曆裡，由手機自己和 Google 同步，沒有網路也能看、也能記。</p><button class="btn wide" data-a="allow">讓栗子看日曆</button></div>`; return pets(); } $('#view').innerHTML = `<form class="hello" novalidate><div class="kuri">${pet(.62)}<p class="say">我是栗子。把你的 <em>Google 日曆</em>交給我，我會好好抄在手帳裡。</p></div>${sub ? `<p class="err">${esc(sub)}</p>` : ''}<label>Apps Script 網址<input type="url" id="h-u" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(cfg.url)}" autocomplete="off" spellcheck="false"></label><label>密碼<input type="text" id="h-k" placeholder="xxxx-xxxx-xxxx-xxxx" autocomplete="off" spellcheck="false" autocapitalize="off"></label><label>這台叫什麼<input type="text" id="h-n" value="${small() ? '我的手機' : '我的電腦'}" maxlength="20"></label><p class="err" id="h-e"></p><div class="btns"><button class="btn" type="submit">連線</button></div><p class="soft small" style="margin-top:14px">網址和密碼只存在這台的瀏覽器裡，行程直接和你的 Google 帳號往來，不會經過別的地方。</p></form>`; pets(); };
const join = async () => {
  const u = $('#h-u').value.trim(), k = $('#h-k').value.trim(), n = $('#h-n').value.trim() || '我的裝置', err = t => { $('#h-e').textContent = t; }, b = $('.hello .btn');
  if (!C.okUrl(u)) return err('網址要是 https://script.google.com/ 開頭、/exec 結尾的那一串。'); if (k.replace(/[^0-9a-z]/gi, '').length !== 16) return err('密碼是 16 個字，請再核對一次。');
  err(''); b.disabled = true; b.textContent = '連線中…'; const old = [cfg.url, cfg.key]; cfg.url = u; cfg.key = k;
  try { const r = await call({ a: 'hi', name: n }); db.cals = r.cals; db.prefs = r.prefs || {}; cfg.off ??= r.cals.filter(c => !c.on).map(c => c.id); sub = ''; tints(); saveCfg(); $('#view').innerHTML = ''; paint(); pull(true); pump(); if (!db.prefs.ink) prefs(p => { p.ink = { ...inks }; }); }
  catch (x) { [cfg.url, cfg.key] = old; if (x.message === 'key') { cfg.key = ''; $('#h-u').value = u; return; } err(x instanceof Net ? '連不上。請確認網路，以及部署時「誰可以存取」選的是「所有人」。' : human(x.message)); b.disabled = false; b.textContent = '連線'; }
};

// ---- 按鈕 ----
const setDay = d => { sel = d; const s = C.span(cfg.view, date, cfg.weeks, cfg.first); if (d < s.first || d > C.plus(s.first, s.n - 1)) date = d; else if (cfg.view === 'day') date = d; };
const ACT = {
  side: () => { cfg.side = !cfg.side; saveCfg(); paint(); }, step: b => { slide = +b.dataset.n; if (cfg.view === 'day') sel = C.step('day', date, 1, slide); go(C.step(cfg.view, date, cfg.weeks, +b.dataset.n)); }, mini: b => go(C.monthAdd(date.slice(0, 8) + '01', +b.dataset.n)),
  today: () => { toNow = true; sel = today(); go(sel); }, view: b => { if (small()) { const s = C.span(cfg.view, date, cfg.weeks, cfg.first), t = today(); date = cfg.view === 'month' && date.slice(0, 7) !== t.slice(0, 7) ? date.slice(0, 8) + '01' : t >= s.first && t < C.plus(s.first, s.n) ? t : date; if (b.dataset.v === 'day') sel = date; } else if (b.dataset.v !== cfg.view && !(cfg.view === 'month' && sel.slice(0, 7) !== date.slice(0, 7))) date = sel; go(date, b.dataset.v); },
  go: b => { sel = b.dataset.d; go(sel); }, tab: b => { if (b.dataset.t === 'day' && cfg.tab === 'day') { sel = today(); setDay(sel); } cfg.tab = b.dataset.t; saveCfg(); paint(); pull(); },
  leaf: b => { const n = +b.dataset.n, turn = () => { setDay(C.plus(sel, n)); paint(); }; if (small()) turn(); else tear(n, turn); pull(); }, pick: b => { shut(); if (small()) { sel = b.dataset.d; openSheet(leafView, { live: 1 }); return pull(); } setDay(b.dataset.d); if (cfg.side) { cfg.tab = 'day'; saveCfg(); } paint(); pull(); },
  menu: () => openSheet(menuView, { live: 1 }), rest: b => { if (small()) return ACT.pick(b); setDay(b.dataset.d); cfg.side = true; cfg.tab = 'day'; saveCfg(); paint(); }, newday: b => { const f = blank(b.dataset.d); f.a = true; f.e = f.s; edit(f); },
  allow: () => N.askPerm(),
  again: async () => { lost = false; if (Ph) { N.sync(); if (sheet?.live) close(); } await pump(); await pull(true); if (!lost) toast(Ph ? '請手機和 Google 同步了，有新的會自己出現。' : '和 Google 一樣了。', null, 2500); }, find: () => { Q = { q: '', l: null, t: 0 }; openSheet(findView); res(); $('#q').focus(); },
  new: b => edit(blank(b?.dataset?.d || (small() ? cfg.view === 'day' ? date : today() : sel))), open: b => { const e = byKey(b.dataset.k); if (!e) return; if (small() && b.closest('.G')) return ACT.pick(b.closest('.W') && !b.closest('.C') ? { dataset: { d: e.ds } } : b.closest('.C')); if (pop === e.key) return shut(); openPop(e.key, b); },
  cal: b => { const o = offs(), c = b.dataset.c; if (o.has(c)) { o.delete(c); db.got = {}; } else o.add(c); cfg.off = [...o]; saveCfg(); paint(); pull(); }, calset: b => openSheet(calView, { c: b.dataset.c, slim: true }),
  gone: () => { const c = calOf(sheet.c); if (!c) return; close(); prefs(p => { p.gone = [...new Set([...(p.gone || []), calKey(c)])]; }); toast(`「${c.n}」從清單移除了。`, ['復原', () => ACT.regain({ dataset: { c: c.id } })]); },
  regain: b => { const c = calOf(b.dataset.c); if (!c) return; cfg.off = (cfg.off || []).filter(x => x !== c.id); db.got = {}; saveCfg(); prefs(p => { p.gone = (p.gone || []).filter(k => k !== calKey(c)); }); pull(true); },
  only: () => { const c = sheet.c; cfg.off = db.cals.filter(q => q.id !== c).map(q => q.id); db.got = {}; saveCfg(); close(); paint(); pull(); }, ink: b => prefs(p => { p.ink = { ...inks, [sheet.c]: b.dataset.k }; }), mark: b => prefs(p => { p.mark = { ...p.mark, [sheet.c]: b.dataset.k }; }), askcal: () => { const c = calOf(sheet.c), v = !shared(c); prefs(p => { (p.ask ??= {})[c.id] = v ? 1 : 0; }); },
  say: ms => { mood = { pose: 0, t: C.say(shown(), cfg.view === 'day' ? date : today(), now()), now: 1 }; clearTimeout(ACT.pt); ACT.pt = setTimeout(() => { mood = null; paint(); }, ms); },
  poke: () => { if (small() && cfg.view !== 'week' && !mood && !$('.hello')) { ACT.say(7000); mood.pose = 1; return paint(); } const l = (small() ? [...LINES.filter(q => !/\[N\]|拖著/.test(q[1])), [0, '要記什麼嗎？按 [＋] 就可以新增。'], [8, '左右[滑一下]，就能翻頁喔。']] : LINES).filter(q => q[1] !== mood?.t), q = l[Math.floor(Math.random() * l.length)]; mood = { pose: q[0], t: q[1] }; clearTimeout(ACT.pt); ACT.pt = setTimeout(() => { mood = null; paint(); }, 7000); if ($('.hello')) pets(); else paint(); },
  shut, edit: () => { const e = byKey(pop); if (!e) return; if (e.wait) return toast('正在存到 Google，等一下再改。'); edit(e.todo ? fromT(e) : from(e)); }, del: () => { const e = byKey(pop); if (!e) return; if (e.wait) return toast('正在存到 Google，等一下再刪。'); F = null; remove(e); }, del2: () => { const e = byKey(F.key); if (e) remove(e); else close(); },
  tick: b => { const e = byKey(b.dataset.k); if (!e) return; shut(); if (e.wait) return toast('正在存到 Google，等一下再勾。'); const done = e.done ? '' : today(); send({ a: 'tedit', c: e.c, id: e.id, v: { done: done ? 1 : 0 } }, { done }, { name: nameOf(e) }); if (done) toast(`收好一顆瓜子：${C.cutText(nameOf(e), 14)}`, null, 2600); }, free: () => { idle = !idle; paint(); },
  kind: b => { const f = F, t = f.t; F = b.dataset.v ? { ...blankT(f.s || f.due), t, d: f.d } : { ...blank(f.due || sel), t, d: f.d }; fresh(); $('#f-t')?.focus(); }, due: b => { F.due = b.dataset.d; fresh(); },
  rsvp: b => { const e = byKey(pop); shut(); send({ a: 'rsvp', c: e.c, id: e.id, s: b.dataset.s }, null, { name: nameOf(e) }); },
  close: () => close(), answer: b => { const a = asking; asking = null; if (a) { $('#shade').hidden = true; $('#shade').innerHTML = ''; sheet = null; a(b.dataset.v); } }, save,
  allday: () => { F.a = !F.a; F.m = null; if (F.a && F.e > F.s && F.et === '00:00') F.e = C.plus(F.e, -1); if (!F.a && F.e === F.s && F.et <= F.st) { const E = C.ms(F.s) + mins(F.st) * C.MIN + cfg.len * C.MIN; F.e = C.ymd(E); F.et = C.hm0(E); } fresh(); },
  bell: b => { const m = b.dataset.m; if (m === 'auto') F.m = null; else if (m === 'none') F.m = []; else { const s = new Set(F.m || []); if (s.has(+m)) s.delete(+m); else s.add(+m); F.m = [...s].sort((a, b) => a - b); } fresh(); }, own: b => { F.k = b.dataset.k; fresh(); },
  rday: b => { const r = F.rr, c = b.dataset.c, l = new Set(r.by.length ? r.by : [C.CODE[C.wday(F.s)]]); if (l.has(c)) { if (l.size > 1) l.delete(c); } else l.add(c); F.rr = { ...r, by: C.CODE.filter(q => l.has(q)) }; F.cus = true; fresh(); },
  said: () => { const r = F.hint, was = { ...F }; if (!r) return; if (F.todo) { F.t = F.said = r.t; F.due = C.ymd(r.at); fresh(); return $('#f-t').focus(); } F.t = r.t; F.said = r.t; if (!r.bare) F.s = C.ymd(r.at); if (r.day) { F.a = true; F.e = F.s; } else { F.a = false; F.st = C.hm0(r.at); if (r.end) { F.e = C.gap(C.ymd(r.at), C.ymd(r.end)) ? C.plus(F.s, 1) : F.s; F.et = C.hm0(r.end); } else toEnd(F, was.a ? { ...was, e: was.s, st: '09:00', et: C.hm0(C.ms(was.s) + (540 + cfg.len) * C.MIN) } : was); } fresh(); $('#f-t').focus(); },
  hit: b => { const e = found.get(b.dataset.k); close(); sel = e.ds; cfg.tab = 'day'; go(e.ds); setTimeout(() => openPop(e.key, $(`#view [data-k="${CSS.escape(e.key)}"]`)), 60); },
  link: async b => { const u = $('#h-u').value.trim(), k = $('#h-k').value.trim(), err = t => { $('#h-e').textContent = t; }; if (!C.okUrl(u)) return err('網址要是 https://script.google.com/ 開頭、/exec 結尾的那一串。'); if (k.replace(/[^0-9a-z]/gi, '').length !== 16) return err('密碼是 16 個字，請再核對一次。'); b.disabled = true; cfg.url = u; cfg.key = k; try { const r = await net({ a: 'hi', name: '我的手機' }); db.prefs.byG = r.prefs?.ink || {}; db.prefs.gone = [...new Set([...(db.prefs.gone || []), ...(r.prefs?.gone || [])])]; await Ph.call({ a: 'prefs', prefs: db.prefs }); saveCfg(); await grabTodo(); tints(); paint(); reSheet(); toast(db.todo.off ? '連上了，但還沒開啟待辦。' : '待辦接上了。'); } catch (x) { cfg.key = ''; saveCfg(); b.disabled = false; err(x instanceof Net ? '連不上，請確認網路。' : x.message === 'key' ? '密碼不對，或已經停用了。' : human(x.message)); } }, unlink: () => { cfg.key = ''; db.todo = { lists: [], items: [], off: 1 }; db.box = db.box.filter(o => o.q.a[0] !== 't'); dirty(); saveCfg(); saveData(); paint(); reSheet(); },
  dm: b => { const s = new Set(cfg.dm), m = +b.dataset.m; if (s.has(m)) s.delete(m); else s.add(m); cfg.dm = [...s].sort((a, b) => a - b); saveCfg(); db.cals.forEach(c => { c.m = cfg.dm; }); reSheet(); }, pin: b => { if (!N.pin(b.dataset.k)) toast('這個主畫面不支援，請長按主畫面，從小工具裡找「栗子行事曆」。'); }, wbg: b => { cfg.wbg = b.dataset.v; saveCfg(); reSheet(); },
  set: async () => { keys = null; checks = null; openSheet(setView); if (Ph) return; try { const r = await call({ a: 'keys' }); keys = { l: r.keys, me: r.dev }; } catch { keys = { l: [], me: '' }; } if (sheet?.view === setView) reSheet(); },
  bellset: async () => { if (Ph) { if (bellOn()) { cfg.bell = false; saveCfg(); return reSheet(); } cfg.bell = true; return N.askNotify(); } if (cfg.bell && Notification.permission === 'granted') cfg.bell = false; else { const p = await Notification.requestPermission(); cfg.bell = p === 'granted'; if (cfg.bell) ringing(true); } saveCfg(); reSheet(); }, belltry: () => Ph ? N.tryBell() : note('教學研究會', '10 分鐘後・這是試看的通知', 'try', null),
  txt: b => { cfg.txt = +b.dataset.v; saveCfg(); paint(); reSheet(); }, theme: b => { cfg.theme = b.dataset.v; saveCfg(); paint(); reSheet(); }, weeks: b => { cfg.weeks = +b.dataset.v; saveCfg(); paint(); reSheet(); pull(); }, first: b => { cfg.first = +b.dataset.v; saveCfg(); paint(); reSheet(); pull(); }, len: b => { cfg.len = +b.dataset.v; saveCfg(); reSheet(); },
  copykey: async () => { try { await navigator.clipboard.writeText(`${cfg.url} ${made}`); toast('複製好了。'); } catch { toast('沒有複製成功，請自己選取密碼。'); } },
  rescue: async () => { const l = Ph.strays(), c = home(); if (!l.length || !c || c.loc) return; if (!await ask(`搬到「${c.n}」嗎？`, `這 ${l.length} 件只存在這支手機，電腦上看不到：${l.slice(0, 8).map(x => `${C.md(x.d)} ${x.t}`).join('、')}${l.length > 8 ? '…' : ''}。搬過去之後，就會和 Google 同步。`, [['取消', '', 'line'], ['搬過去', '1']])) return close(); close(); try { toast(`搬好了 ${Ph.rescue(c.id)} 件。`); } catch (x) { toast('沒有全部搬完：' + human(x.message)); } kuriChanged(); N.sync(); },
  newkey: async b => { b.disabled = true; try { made = (await call({ a: 'newkey', name: '還沒連線的裝置' })).key; const r = await call({ a: 'keys' }); keys = { l: r.keys, me: r.dev }; } catch { toast('現在連不上，等一下再試。'); } reSheet(); },
  offkey: async b => { b.disabled = true; try { await call({ a: 'offkey', id: b.dataset.i }); keys.l = keys.l.filter(k => k.id !== b.dataset.i); toast('停用了，那台要重新連線才能用。'); } catch { toast('現在連不上，等一下再試。'); } reSheet(); },
  check: async () => { checks = 1; reSheet(); try { checks = (await call({ a: 'check' })).list; } catch (x) { checks = human(x.message); } reSheet(); },
  forget: async () => { const n = db.box.length; if (!await ask('這台要登出嗎？', n ? `還有 ${n} 個改動沒送到 Google，登出就會不見。` : '下次要用，得再貼一次網址和密碼。', [['取消', '', 'line'], ['登出', '1', 'red']])) return ACT.set(); localStorage.removeItem(KEY); localStorage.removeItem(DATA); location.reload(); },
};
let quiet = 0;
document.addEventListener('click', e => {
  if (now() < quiet) { e.preventDefault(); e.stopPropagation(); return; }
  const b = e.target.closest('[data-a]');
  if (e.target.id === 'shade' && !e.target.dataset.ask && !F) return close();
  if (pop && !e.target.closest('#pop') && b?.dataset.a !== 'open') { shut(); if (!b || ['pick', 'newday'].includes(b.dataset.a) || e.target.closest('.col')) return; }
  if (!b) return; if (b.tagName !== 'A') e.preventDefault(); ACT[b.dataset.a]?.(b, e);
});
document.addEventListener('submit', e => { e.preventDefault(); join(); });
document.addEventListener('dblclick', e => { const c = e.target.closest('.C'); if (c && !e.target.closest('.ev,.B,button')) edit(blank(c.dataset.d)); });
document.addEventListener('input', e => {
  const f = e.target.dataset.f, v = e.target.value; if (e.target.id === 'q') { Q.q = v; return seek(); } if (e.target.id === 'h-u' && $('#h-k')) { const u = v.match(/https:\/\/script\.google\.com\/\S+?\/exec/), k = v.replace(u?.[0] || '', '').match(/\b(?:[0-9a-z]{4}-){3}[0-9a-z]{4}\b/i); if (u && k) { e.target.value = u[0]; $('#h-k').value = k[0]; } return; } if (!F || !f) return;
  if (['t', 'l', 'd'].includes(f)) { F[f] = v; if (f === 't') hint(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 's-cal') { cfg.cal = e.target.value; saveCfg(); return; }
  const f = e.target.dataset.f, v = e.target.value; if (!F || !f || ['t', 'l', 'd'].includes(f)) return; const was = { ...F }, r = F.rr;
  if (f === 's' || f === 'st') { if (!v) return; F[f] = v; toEnd(F, was); if (f === 's' && r && !r.odd) { const k = C.ruleList(was.s).find(([, q]) => C.ruleSame(q, r, was.s)); if (k && !F.cus) F.rr = C.ruleList(v).find(q => q[0] === k[0])[1]; else if (r.f === 'MONTHLY') F.rr = { ...r, by: r.by.length ? [C.nthCode(v)] : [], md: r.by.length ? 0 : C.num(v) }; else if (r.f === 'WEEKLY' && r.by.length === 1) F.rr = { ...r, by: [C.CODE[C.wday(v)]] }; } }
  else if (f === 'e' || f === 'et') { if (v) F[f] = v; }
  else if (f === 'c') { F.c = v; } else if (f === 'due') F.due = v;
  else if (f === 'rr') { F.cus = v === 'X'; F.rr = v === 'X' ? r ? { ...r } : C.ruleList(F.s)[2][1] : C.ruleList(F.s).find(q => q[0] === v)[1]; if (!v) F.rr = null; }
  else if (f === 'ri') F.rr = { ...r, i: Math.min(99, Math.max(1, +v || 1)) }; else if (f === 'rf') F.rr = { ...r, f: v, by: v === 'WEEKLY' ? [C.CODE[C.wday(F.s)]] : [], md: v === 'MONTHLY' ? C.num(F.s) : 0 };
  else if (f === 'rm') F.rr = { ...r, by: v === 'n' ? [C.nthCode(F.s)] : [], md: v === 'n' ? 0 : C.num(F.s) }; else if (f === 'ru') F.rr = { ...r, u: v === 'u' ? C.monthAdd(F.s, 3) : '', n: v === 'n' ? 10 : 0 }; else if (f === 'rud') F.rr = { ...r, u: v || r.u }; else if (f === 'rn') F.rr = { ...r, n: Math.min(500, Math.max(1, +v || 1)) };
  if (f[0] === 'r' && f !== 'rr') F.cus = true; fresh();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (drag) return endDrag(false); if (sheet) return close(); return shut(); }
  if (sheet && e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.target.id === 'f-t') && F && !e.isComposing) { e.preventDefault(); return save(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button]')) { e.preventDefault(); return e.target.click(); }
  if (sheet || !live() || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(), v = { d: 'day', 1: 'day', w: 'week', 2: 'week', x: 'weeks', 3: 'weeks', m: 'month', 4: 'month' }[k];
  if (v) ACT.view({ dataset: { v } }); else if (k === 't') ACT.today(); else if (k === 'n' || k === 'c') ACT.new(); else if (k === '/') ACT.find(); else if (k === 'j' || k === 'arrowright' || k === 'pagedown') ACT.step({ dataset: { n: 1 } }); else if (k === 'k' || k === 'arrowleft' || k === 'pageup') ACT.step({ dataset: { n: -1 } }); else if (k === 'r') ACT.again(); else if (pop && k === 'e' && canEdit(byKey(pop))) ACT.edit(); else if (pop && (k === 'delete' || k === 'backspace') && canEdit(byKey(pop))) ACT.del(); else return; e.preventDefault();
});
// 在月曆上滾輪換月
let wheel = 0, wt = 0; document.addEventListener('wheel', e => { if (sheet || pop || !e.target.closest('.G') || Math.abs(e.deltaY) < 4) return; if (now() - wt > 400) wheel = 0; wt = now(); wheel += e.deltaY; if (Math.abs(wheel) >= 100 && now() > ACT.wn) { ACT.wn = now() + 350; const n = Math.sign(wheel); wheel = 0; go(cfg.view === 'month' ? C.step('month', date, 0, n) : C.plus(date, 7 * n)); } }, { passive: true }); ACT.wn = 0;

// ---- 拖曳 ----
const under = (x, y, q) => document.elementsFromPoint(x, y).find(e => e.matches(q));
const snap = (col, y) => Math.max(0, Math.min(1440, Math.round((y - col.getBoundingClientRect().top) / HH * 4) * 15));
document.addEventListener('pointerdown', e => {
  if (e.button || e.pointerType === 'touch' || sheet || $('.hello')) return; const b = e.target.closest('.ev,.B,.blk'), col = e.target.closest('.col'), cell = under(e.clientX, e.clientY, '.C');
  if (b && !b.closest('.Ta')) { const v = byKey(b.dataset.k); if (!v || v.wait || v.done || !canEdit(v) || e.target.closest('.tick')) return; drag = { v, b, x: e.clientX, y: e.clientY, mode: b.matches('.blk') ? e.target.matches('u') ? 'size' : 'time' : 'day', day: (cell || col)?.dataset.d, id: e.pointerId }; if (drag.mode === 'time') drag.off = snap(col, e.clientY) - (v.S - C.ms(col.dataset.d)) / C.MIN; }
  else if (col && db.cals.some(c => c.w)) drag = { mode: 'new', col, x: e.clientX, y: e.clientY, a: Math.floor(snap(col, e.clientY) / 30) * 30, day: col.dataset.d };
});
document.addEventListener('pointermove', e => {
  if (!drag) return; const g = drag; if (!g.on) { if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return; if (g.mode === 'new' && pop) { shut(); } g.on = true; shut(); g.b?.classList.add('dim'); if (g.mode === 'day') { g.g = document.createElement('div'); g.g.className = 'ghosty'; g.g.style.cssText = ink(g.v); g.g.textContent = nameOf(g.v); document.body.append(g.g); } document.body.style.cursor = g.mode === 'size' ? 'ns-resize' : g.mode === 'new' ? 'cell' : 'grabbing'; }
  e.preventDefault();
  if (g.mode === 'day') { g.g.style.transform = `translate(${e.clientX + 10}px,${e.clientY + 8}px)`; const c = under(e.clientX, e.clientY, '.C'); if (c !== g.c) { g.c?.classList.remove('drop'); c?.classList.add('drop'); g.c = c; } return; }
  const ts = $('.Ts'), r = ts.getBoundingClientRect(); if (e.clientY > r.bottom - 26) ts.scrollTop += 10; if (e.clientY < r.top + 26) ts.scrollTop -= 10;
  const col = g.mode === 'time' ? under(e.clientX, e.clientY, '.col') || g.to : g.col || g.b.closest('.col'), y = snap(col, e.clientY); g.to = col; let a, z;
  if (g.mode === 'new') { a = Math.min(g.a, y); z = Math.max(g.a + 15, y); } else if (g.mode === 'size') { a = (g.v.S - C.ms(col.dataset.d)) / C.MIN; z = Math.max(a + 15, y); } else { a = Math.max(0, Math.min(1425, y - g.off)); z = a + (g.v.E - g.v.S) / C.MIN; }
  g.A = a; g.Z = z; if (!g.n) { g.n = document.createElement('div'); g.n.className = 'blk new'; g.n.style.cssText = g.v ? ink(g.v) : `--k:${inkOf(inks[blank().c])}`; } if (g.n.parentNode !== col) col.append(g.n);
  g.n.style.top = a / 60 * HH + 'px'; g.n.style.height = Math.max(18, (z - a) / 60 * HH - 2) + 'px'; g.n.style.left = '2px'; g.n.style.right = '6px'; const at = C.ms(col.dataset.d); g.n.innerHTML = `<b>${g.v ? esc(nameOf(g.v)) : '新行程'}</b><small>${C.hm(at + a * C.MIN)} – ${C.hm(at + z * C.MIN)}</small>`;
});
const endDrag = ok => {
  const g = drag; if (!g) return; drag = null; document.body.style.cursor = ''; g.g?.remove(); g.n?.remove(); g.b?.classList.remove('dim'); g.c?.classList.remove('drop');
  if (!g.on) { if (ok && g.mode === 'new' && !pop) { const S = C.ms(g.day) + g.a * C.MIN; quiet = now() + 50; edit(blank(g.day, S, S + cfg.len * C.MIN)); } return; }
  quiet = now() + 60; if (!ok) return; const v = g.v;
  if (g.mode === 'day') { const n = g.c && g.day ? C.gap(g.day, g.c.dataset.d) : 0; if (!n) return; if (v.todo) shift(v, C.plus(v.ds, n)); else if (v.a) shift(v, C.plus(v.ds, n), C.plus(v.de, n + 1)); else { const S = C.ms(C.plus(v.ds, n)) + (v.S - C.ms(v.ds)); shift(v, S, S + v.E - v.S); } return; }
  const at = C.ms(g.to.dataset.d), S = at + g.A * C.MIN, E = at + g.Z * C.MIN; if (g.mode === 'new') return edit(blank(g.to.dataset.d, S, E)); if (S !== v.S || E !== v.E) shift(v, S, E);
};
document.addEventListener('pointerup', () => endDrag(true)); document.addEventListener('pointercancel', () => endDrag(false));

// ---- 手機：左右滑翻頁、App 叫得到的事 ----
let tx = null; document.addEventListener('touchstart', e => { const t = e.touches[0]; tx = e.touches.length === 1 && small() && !sheet && !pop && e.target.closest('.Pb,.strip') ? [t.clientX, t.clientY] : null; }, { passive: true });
document.addEventListener('touchend', e => { if (!tx) return; const t = e.changedTouches[0], x = t.clientX - tx[0], y = t.clientY - tx[1]; tx = null; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) { quiet = now() + 350; ACT.step({ dataset: { n: x < 0 ? 1 : -1 } }); } }, { passive: true });
self.kuriPerm = ok => { may = ok; if (!ok) { toast('沒有日曆權限，栗子看不到行程。', ['去設定', () => N.openSettings()]); return; } $('#view').innerHTML = ''; tints(); paint(); pull(true); };
self.kuriNotify = ok => { cfg.bell = cfg.bell && ok; saveCfg(); reSheet(); if (!ok) toast('手機擋住了通知，要到設定打開。', ['去設定', () => N.openSettings()]); };
self.kuriChanged = () => { const p = !!N?.perm(); if (p !== may) { may = p; if (!p) return hello(); $('#view').innerHTML = ''; } if (may) { ver++; db.got = {}; pull(true); } };
self.kuriBack = () => { if (sheet) { close(); return true; } if (pop) { shut(); return true; } if (live() && date !== today() && !(today() >= C.span(cfg.view, date, cfg.weeks, cfg.first).first && today() < C.plus(C.span(cfg.view, date, cfg.weeks, cfg.first).first, C.span(cfg.view, date, cfg.weeks, cfg.first).n))) { ACT.today(); return true; } return false; };
self.kuriGo = o => { if (!live()) return; close(); shut(); if (o.add) { edit(blank(o.d || today())); return; } sel = o.d; if (o.k) { go(o.d); return pull(true).finally(() => setTimeout(() => openPop(o.k), 60)); } go(o.d); if (small()) openSheet(leafView, { live: 1 }); };

// ---- 開始 ----
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { shut(); paint(); }, 120); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { roll(); paint(); pump(); pull(); } else saveData(true); });
addEventListener('online', () => { lost = false; pump(); pull(true); });
let was = today(); const roll = () => { const t = today(); if (t !== was) { if (sel === was) sel = t; if (date === was) date = t; was = t; dirty(); } };
setInterval(() => { if (document.hidden || !live()) return; roll(); if (!sheet && !pop && !drag) paint(); pump(); pull(); }, C.MIN);
setInterval(() => { roll(); ringing(); if (document.hidden && cfg.bell && cfg.key) pull(); }, 20000);
if (Ph) N.ready();
self.kuriTest = { db, cfg, pull, pump, ringing, call };
if (Ph ? may : cfg.key && cfg.url) { tints(); paint(); pull(true); pump(); } else hello();
if (!Ph && 'serviceWorker' in navigator && location.protocol === 'https:') {
  // 有新版就自動換上：下載好之後重新整理一次。正在填表單、看小卡或還有東西沒送出時先等等
  const sw = navigator.serviceWorker, had = !!sw.controller; let fresh2 = false; const turn = () => { if (fresh2 && !sheet && !pop && !drag && !db.box.length) { fresh2 = false; try { sessionStorage.setItem('kuri-new', '1'); } catch { /* 沒關係 */ } saveData(true); location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (had) { fresh2 = true; turn(); } }); setInterval(turn, 3000);
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => { const look = () => r.update().catch(() => {}); setInterval(look, 30 * C.MIN); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); }); }).catch(() => {});
  try { if (sessionStorage.getItem('kuri-new')) { sessionStorage.removeItem('kuri-new'); setTimeout(() => toast('換成新版了。'), 800); } } catch { /* 沒關係 */ }
}
document.fonts?.ready.then(() => paint());
})();
