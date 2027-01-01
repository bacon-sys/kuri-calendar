// 假的 Google 日曆：跑的是真正的 google/Code.gs，只有日曆資料是假的。node tests/fake_calendar.js 8788
const vm = require('vm'), fs = require('fs'), http = require('http'), path = require('path'), crypto = require('crypto');
const CODE = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], OFF = 8 * 36e5, DAY = 864e5;
const clone = o => JSON.parse(JSON.stringify(o)), p2 = n => String(n).padStart(2, '0');
const stamp = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), dstr = t => new Date(t).toISOString().slice(0, 10);
const abs = s => /[zZ]|[+-]\d\d:\d\d$/.test(s) ? Date.parse(s) : Date.parse(s + 'Z') - OFF, iso = t => new Date(t + OFF).toISOString().slice(0, 19) + '+08:00';
const val = x => x.date ? Date.parse(x.date + 'T00:00Z') : abs(x.dateTime);
const rule = r => Object.fromEntries(r.slice(6).split(';').map(x => x.split('=')));
const starts = m => {
  const r = m.recurrence?.find(x => /^RRULE:/.test(x)); if (!r) return [];
  const p = rule(r), day = !!m.start.date, s = val(m.start), L = day ? 0 : OFF, base = new Date(s + L), tod = (s + L) % DAY, i = +p.INTERVAL || 1, out = [], lim = s + 800 * DAY;
  const until = p.UNTIL ? day || p.UNTIL.length === 8 ? Date.parse(p.UNTIL.slice(0, 8).replace(/(....)(..)(..)/, '$1-$2-$3') + 'T23:59Z') : Date.parse(p.UNTIL.replace(/(....)(..)(..)T(..)(..)(..)Z/, '$1-$2-$3T$4:$5:$6Z')) : Infinity;
  const push = t => { if (t >= s && t <= until && out.length < (+p.COUNT || 1e9)) out.push(t); }, by = p.BYDAY?.split(',');
  const d0 = Math.floor((s + L) / DAY) * DAY, at = d => d + tod - L;
  if (p.FREQ === 'DAILY') for (let d = d0; d < lim; d += i * DAY) push(at(d));
  if (p.FREQ === 'WEEKLY') for (let w = d0 - base.getUTCDay() * DAY; w < lim; w += 7 * i * DAY) for (let k = 0; k < 7; k++) if ((by || [CODE[base.getUTCDay()]]).includes(CODE[k])) push(at(w + k * DAY));
  if (p.FREQ === 'MONTHLY') for (let k = 0; k < 30; k += i) { const y = base.getUTCFullYear(), mo = base.getUTCMonth() + k; if (by) { const [, n, c] = by[0].match(/^(-?\d+)(..)$/), l = []; for (let d = Date.UTC(y, mo, 1); new Date(d).getUTCMonth() === ((mo % 12) + 12) % 12; d += DAY) if (CODE[new Date(d).getUTCDay()] === c) l.push(d); const q = n < 0 ? l[l.length + +n] : l[n - 1]; if (q !== undefined) push(at(q)); } else { const d = Date.UTC(y, mo, +p.BYMONTHDAY || base.getUTCDate()); if (new Date(d).getUTCMonth() === mo % 12) push(at(d)); } }
  if (p.FREQ === 'YEARLY') for (let k = 0; k < 4; k += i) push(at(Date.UTC(base.getUTCFullYear() + k, base.getUTCMonth(), base.getUTCDate())));
  return out;
};
const make = () => {
  const cals = [], props = {}, cache = {}, logs = [], calls = []; let seq = 0, broken = '';
  const err = m => { throw new Error('API call to calendar failed with error: ' + m); };
  const C = id => cals.find(c => c.id === id) || err('Not Found');
  const W = id => { const c = C(id); if (!['owner', 'writer'].includes(c.accessRole)) err('You need to have writer access to this calendar.'); return c; };
  const inst = (c, m) => starts(m).map(t => { const day = !!m.start.date, id = m.id + '_' + (day ? dstr(t).replace(/-/g, '') : stamp(t)), len = val(m.end) - val(m.start), { recurrence, ...b } = m; const o = { ...clone(b), id, recurringEventId: m.id, originalStartTime: day ? { date: dstr(t) } : { dateTime: iso(t), timeZone: 'Asia/Taipei' }, start: day ? { date: dstr(t) } : { dateTime: iso(t), timeZone: 'Asia/Taipei' }, end: day ? { date: dstr(t + len) } : { dateTime: iso(t + len), timeZone: 'Asia/Taipei' } }; return { ...o, ...clone(c.ex[id] || {}) }; });
  const find = (c, id) => { const m = c.items.find(e => e.id === id); if (m) return m; const b = c.items.find(e => e.recurrence && id.startsWith(e.id + '_')); return (b && inst(c, b).find(e => e.id === id)) || err('Not Found'); };
  const norm = x => x && (x.date ? { date: x.date } : { dateTime: iso(abs(x.dateTime)), timeZone: x.timeZone || 'Asia/Taipei' });
  const check = e => { if (!e.start || !e.end || !!e.start.date !== !!e.end.date) err('Invalid start or end'); if (e.start.date && e.start.dateTime) err('Invalid start time.'); if (val(e.end) < val(e.start) || (e.start.date && e.end.date <= e.start.date)) err('The specified time range is empty.'); for (const o of e.reminders?.overrides || []) if (o.minutes < 0 || o.minutes > 40320) err('Invalid reminder'); if ((e.reminders?.overrides || []).length > 5) err('Too many reminders'); };
  const put = (c, id, b) => {
    const m = c.items.find(e => e.id === id), tgt = m || find(c, id), n = clone(tgt);
    for (const k in b) if (b[k] === null) delete n[k]; else if (k === 'start' || k === 'end') { const q = { ...n[k] }; for (const j in b[k]) if (b[k][j] === null) delete q[j]; else q[j] = b[k][j]; n[k] = q; } else n[k] = clone(b[k]);
    check(n); n.start = norm(n.start); n.end = norm(n.end);
    if (m) { Object.keys(m).forEach(k => delete m[k]); Object.assign(m, n); if (n.status === 'confirmed') m.status = 'confirmed'; return clone(m); }
    const ex = c.ex[id] ||= {}; for (const k in b) if (b[k] === null) delete ex[k]; else ex[k] = k === 'start' || k === 'end' ? n[k] : clone(b[k]);
    return find(c, id);
  };
  const Events = {
    list: (id, o) => { if (broken) err(broken); const c = C(id), a = Date.parse(o.timeMin), z = Date.parse(o.timeMax); calls.push(['list', id, o.timeMin, o.timeMax]); let l = c.items.flatMap(e => e.recurrence ? e.status === 'cancelled' ? [] : inst(c, e) : [e]).filter(e => e.status !== 'cancelled' && val(e.start) - (e.start.date ? OFF : 0) < z && val(e.end) - (e.end.date ? OFF : 0) > a); if (o.q) l = l.filter(e => ((e.summary || '') + (e.location || '') + (e.description || '')).includes(o.q)); if (o.orderBy) l.sort((x, y) => val(x.start) - val(y.start)); const s = +(o.pageToken || 0), n = Math.min(o.maxResults, 40); return { items: clone(l.slice(s, s + n)), ...(s + n < l.length && { nextPageToken: String(s + n) }) }; },
    get: (id, e) => clone(find(C(id), e)),
    insert: (b, id) => { const c = W(id); if (b.id && c.items.some(e => e.id === b.id)) err('The requested identifier already exists.'); if (b.id && !/^[0-9a-v]{5,}$/.test(b.id)) err('Invalid resource id value.'); for (const k in b) if (b[k] === null) err('null ' + k); check(b); const e = { id: 'g' + (++seq) + 'abc', status: 'confirmed', organizer: { self: true }, reminders: { useDefault: true }, htmlLink: 'https://www.google.com/calendar/event?eid=' + seq, ...clone(b) }; e.start = norm(e.start); e.end = norm(e.end); c.items.push(e); return clone(e); },
    patch: (b, id, e) => put(W(id), e, b), update: (b, id, e) => put(W(id), e, b),
    remove: (id, e) => { const c = W(id), m = c.items.find(q => q.id === e); if (m) { if (m.status === 'cancelled') err('Resource has been deleted'); m.status = 'cancelled'; } else { find(c, e); (c.ex[e] ||= {}).status = 'cancelled'; } },
    move: (id, e, to) => { const c = W(id), t = W(to), i = c.items.findIndex(q => q.id === e); if (i < 0) err('Cannot move an instance'); const [m] = c.items.splice(i, 1); t.items.push(m); for (const k in c.ex) if (k.startsWith(e + '_')) { t.ex[k] = c.ex[k]; delete c.ex[k]; } return clone(m); },
    instances: (id, e, o) => { const c = C(id), m = find(c, e); return { items: inst(c, m).filter(q => (o.showDeleted || q.status !== 'cancelled') && (!o.timeMax || val(q.start) < Date.parse(o.timeMax))) }; },
  };
  const tl = [], TL = id => tl.find(l => l.id === id) || err('Not Found'), TT = (l, id) => TL(l).items.find(t => t.id === id) || err('Not Found');
  const Tasks = { Tasklists: { list: () => tl.length ? { items: tl.map(l => ({ id: l.id, title: l.title })) } : {} }, Tasks: {
    list: (l, o) => { const a = TL(l).items.filter(t => o.showCompleted !== false || t.status !== 'completed'), s = +(o.pageToken || 0), n = Math.min(o.maxResults, 3); return { ...(a.length && { items: clone(a.slice(s, s + n)) }), ...(s + n < a.length && { nextPageToken: String(s + n) }) }; },
    get: (l, id) => clone(TT(l, id)), insert: (b, l) => { const t = { id: 'T' + ++seq + '_x-Y', status: 'needsAction', ...clone(b) }; TL(l).items.unshift(t); return clone(t); },
    patch: (b, l, id) => { const t = TT(l, id); for (const k in b) if (b[k] === null) delete t[k]; else t[k] = b[k]; return clone(t); }, remove: (l, id) => { TT(l, id); TL(l).items = TL(l).items.filter(t => t.id !== id); } } };
  const ctx = vm.createContext({ JSON, Date, console: { log: t => logs.push(t) },
    Calendar: { CalendarList: { list: () => { if (broken) err(broken); return { items: cals.map(({ items, ex, ...c }) => clone(c)) }; } }, Calendars: { insert: b => { const c = { id: 'cal' + cals.length + '@x', accessRole: 'owner', selected: true, backgroundColor: '#9fc6e7', items: [], ex: {}, ...b }; cals.push(c); return { id: c.id }; } }, Events },
    ContentService: { MimeType: { JSON: 'j' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { if (String(v).length > 9000) throw Error('too big'); props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 }, computeDigest: (a, t) => [...crypto.createHash('sha256').update(t).digest()].map(b => b > 127 ? b - 256 : b), formatDate: (d, z, f) => { const s = new Date(+d + OFF).toISOString(); return f.length > 12 ? s.slice(0, 16) : s.slice(0, 10); } } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../google/Code.gs'), 'utf8'), ctx);
  const cal = (summary, backgroundColor, accessRole = 'owner', more) => { const c = { id: 'c' + cals.length + '@test', summary, backgroundColor, accessRole, selected: true, items: [], ex: {}, ...more }; cals.push(c); return c.id; };
  const T = s => s.length === 10 ? { date: s } : { dateTime: s, timeZone: 'Asia/Taipei' };
  const add = (c, summary, s, e, more) => { const k = cals.find(q => q.id === c || q.summary === c); const v = { id: 'g' + (++seq) + 'abc', status: 'confirmed', summary, start: norm(T(s)), end: norm(T(e)), reminders: { useDefault: true }, organizer: { self: true }, ...more }; k.items.push(v); return v; };
  const todo = (list, title, due, more) => { let l = tl.find(q => q.title === list); if (!l) tl.push(l = { id: 'L' + tl.length, title: list, items: [] }); if (title) l.items.push({ id: 'T' + ++seq + '-a_b', title, status: 'needsAction', ...(due && { due: due + 'T00:00:00.000Z' }), ...more }); ctx.Tasks = Tasks; };
  const show = c => { const k = cals.find(q => q.id === c || q.summary === c); return k.items.flatMap(e => e.recurrence ? e.status === 'cancelled' ? [] : inst(k, e) : [e]).filter(e => e.status !== 'cancelled').sort((a, b) => val(a.start) - val(b.start)).map(e => `${e.start.date || iso(val(e.start)).slice(0, 16)} ${e.summary}`); };
  return { todo, tl, ctx, cals, props, logs, calls, cal, add, show, find: (c, id) => find(C(c), id), key: () => vm.runInContext("newKey_('測試')", ctx), post: q => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(q) } }).t), raw: b => ctx.doPost({ postData: { contents: b } }).t, breakIt: m => { broken = m; } };
};
module.exports = make;
if (require.main === module) {
  const g = make(), seedFile = process.argv[3]; if (seedFile) require(path.resolve(seedFile))(g);
  const key = g.key();
  http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => {
    if (q.url === '/key') return r.end(key); if (q.url === '/newkey') return r.end(g.key());
    if (q.url === '/ctl') { try { const c = JSON.parse(b); let v = null; if (c.add) v = g.add(...c.add); if (c.break !== undefined) g.breakIt(c.break); if (c.show) v = g.show(c.show); if (c.event) v = g.cals.find(k => k.summary === c.event[0]).items.filter(e => e.summary === c.event[1] && e.status !== 'cancelled'); if (c.todo) { g.todo(...c.todo); v = 1; } if (c.todos) v = g.tl.flatMap(l => l.items.map(t => ({ ...t, list: l.title }))); if (c.drop) { const e = g.cals.flatMap(k => k.items).find(e => e.summary === c.drop); e.status = 'cancelled'; } return r.end(JSON.stringify(v)); } catch (x) { r.statusCode = 500; return r.end(String(x.stack)); } }
    r.setHeader('Content-Type', 'application/json'); r.end(g.raw(b));
  }); }).listen(+process.argv[2] || 8788);
}
