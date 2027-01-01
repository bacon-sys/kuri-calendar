// 栗子行事曆的 Google 日曆窗口。
// 放在自己的 Google 帳號裡，栗子拿密碼來問，才讀得到、改得了日曆。

/** 每一台要用的裝置執行一次：先檢查日曆能不能用，再給一組新密碼。密碼只會顯示這一次。 */
function start() {
  const r = check_(), bad = r.filter(x => !x[1]);
  console.log(bad.length ? '這些項目沒過，請截圖給 Claude：' + bad.map(x => x[0] + (x[2] ? '（' + x[2] + '）' : '')).join('、') : '日曆檢查：' + r.length + ' 項全部通過');
  const k = newKey_('新裝置');
  console.log('要填進栗子的密碼：' + k);
}

/** 換成新版程式之後執行這個：重新檢查和授權，不會產生新密碼。 */
function update() {
  const bad = check_().filter(x => !x[1]);
  console.log(bad.length ? '這些項目沒過，請截圖給 Claude：' + bad.map(x => x[0] + (x[2] ? '（' + x[2] + '）' : '')).join('、') : '檢查全部通過' + (TODO_() ? '，待辦也可以用了' : '。待辦還沒開啟：在「服務」加入 Google Tasks API 後再執行一次'));
}

/** 懷疑密碼外流時執行這個：所有裝置的密碼馬上失效。之後再執行 start 拿新的。 */
function resetAll() {
  PropertiesService.getScriptProperties().deleteProperty('keys');
  console.log('所有密碼都失效了。請再執行 start 拿新密碼。');
}

function doGet() { return ContentService.createTextOutput('栗子的日曆窗口開著。請從栗子行事曆連線。'); }

function doPost(e) {
  let r;
  try {
    const q = JSON.parse(e.postData.contents), me = who_(q.k);
    r = me ? work_(q, me) : { ok: false, error: 'key' };
  } catch (x) { r = { ok: false, error: msg_(x) }; }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

const msg_ = x => String(x && x.message || x).slice(0, 300);
const props_ = () => PropertiesService.getScriptProperties();
const read_ = (k, d) => { try { return JSON.parse(props_().getProperty(k)) || d; } catch (x) { return d; } };
const save_ = (k, v) => props_().setProperty(k, JSON.stringify(v));

// ---- 密碼：只存指紋，不存密碼本身 ----
const hash_ = k => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, k).map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
const plain_ = k => String(k || '').toLowerCase().replace(/[^0-9a-z]/g, '');

function newKey_(name) {
  const raw = Utilities.getUuid().replace(/-/g, ''), k = raw.slice(0, 12) + raw.slice(20, 24), l = read_('keys', []);
  l.push({ id: raw.slice(24, 32), h: hash_(k), n: name, at: Date.now(), seen: 0 });
  save_('keys', l.slice(-20));
  return k.replace(/(.{4})(?=.)/g, '$1-');
}

function who_(k) {
  k = plain_(k);
  if (k.length !== 16) return null;
  const h = hash_(k);
  return read_('keys', []).find(x => x.h === h) || null;
}

function touch_(me, name) {
  const now = Date.now();
  if (!name && now - me.seen < 36e5) return;
  const l = read_('keys', []), x = l.find(q => q.id === me.id);
  if (!x) return;
  x.seen = now;
  if (name) x.n = String(name).slice(0, 30);
  save_('keys', l);
}

// ---- 分派 ----
const WRITE_ = { add: add_, edit: edit_, del: del_, back: back_, rsvp: rsvp_, tadd: tadd_, tedit: tedit_, tdel: tdel_ };

function work_(q, me) {
  if (q.a === 'hi') { touch_(me, q.name); return { ok: true, cals: cals_(), prefs: read_('prefs', {}), dev: me.id }; }
  if (q.a === 'pull') { touch_(me); return pull_(q); }
  if (q.a === 'get') return { ok: true, rr: Calendar.Events.get(q.c, q.id).recurrence || [] };
  if (q.a === 'find') return find_(q);
  if (q.a === 'todo') return todo_();
  if (q.a === 'keys') return { ok: true, dev: me.id, keys: read_('keys', []).map(x => ({ id: x.id, n: x.n, at: x.at, seen: x.seen })) };
  if (q.a === 'check') return { ok: true, list: check_() };
  return locked_(() => {
    if (q.a === 'prefs') { save_('prefs', q.prefs || {}); return { ok: true }; }
    if (q.a === 'newkey') return { ok: true, key: newKey_(String(q.name || '新裝置').slice(0, 30)) };
    if (q.a === 'offkey') { save_('keys', read_('keys', []).filter(x => x.id !== q.id)); return { ok: true }; }
    if (!WRITE_[q.a]) throw new Error('看不懂的要求');
    // 沒收到回覆會再送一次：同一個動作只做一次
    const c = CacheService.getScriptCache(), had = q.o && c.get('op' + q.o);
    if (had) return JSON.parse(had);
    const r = WRITE_[q.a](q);
    r.ok = true;
    if (q.o) c.put('op' + q.o, JSON.stringify(r), 21600);
    return r;
  });
}

function locked_(f) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return f(); } finally { lock.releaseLock(); }
}

// ---- 讀 ----
function cals_() {
  let page; const l = [];
  do { const r = Calendar.CalendarList.list({ maxResults: 250, pageToken: page }); l.push.apply(l, r.items || []); page = r.nextPageToken; } while (page);
  return l.filter(c => !c.deleted && c.accessRole !== 'freeBusyReader').map(c => ({
    id: c.id, n: c.summaryOverride || c.summary || '', w: c.accessRole === 'owner' || c.accessRole === 'writer' ? 1 : 0,
    bg: c.backgroundColor || '', on: c.selected ? 1 : 0, p: c.primary ? 1 : 0,
    m: (c.defaultReminders || []).filter(x => x.method === 'popup').map(x => x.minutes)
  }));
}

const FIELDS_ = 'nextPageToken,items(id,status,summary,location,description,colorId,start,end,recurringEventId,hangoutLink,attendees(email,displayName,responseStatus,self,organizer,resource),organizer(self),reminders,transparency,visibility,eventType,htmlLink)';

function pull_(q) {
  const cals = cals_(), skip = new Set(q.skip || []), events = [], bad = {};
  for (const c of cals) {
    if (skip.has(c.id)) continue;
    try {
      let page;
      do {
        const r = Calendar.Events.list(c.id, { timeMin: q.from, timeMax: q.to, singleEvents: true, maxResults: 2500, pageToken: page, fields: FIELDS_ });
        for (const e of r.items || []) if (e.status !== 'cancelled') events.push(slim_(e, c.id));
        page = r.nextPageToken;
      } while (page);
    } catch (x) { bad[c.id] = msg_(x); }
  }
  return { ok: true, cals: cals, prefs: read_('prefs', {}), events: events, bad: bad };
}

function find_(q) {
  const events = [], skip = new Set(q.skip || []);
  for (const c of cals_()) {
    if (skip.has(c.id)) continue;
    try {
      const r = Calendar.Events.list(c.id, { q: q.q, timeMin: q.from, timeMax: q.to, singleEvents: true, orderBy: 'startTime', maxResults: 100, fields: FIELDS_ });
      for (const e of r.items || []) if (e.status !== 'cancelled') events.push(slim_(e, c.id));
    } catch (x) { /* 這本找不了就跳過 */ }
  }
  return { ok: true, events: events };
}

/** 只帶畫面要用的欄位。 */
function slim_(e, c) {
  const o = { id: e.id, c: c, t: e.summary || '' };
  if (e.start.date) { o.a = 1; o.s = e.start.date; o.e = e.end.date; } else { o.s = e.start.dateTime; o.e = e.end.dateTime; }
  if (e.location) o.l = e.location;
  if (e.description) o.d = e.description;
  if (e.colorId) o.k = e.colorId;
  if (e.recurringEventId) o.r = e.recurringEventId;
  if (e.hangoutLink) o.u = e.hangoutLink;
  if (e.htmlLink) o.h = e.htmlLink;
  if (e.transparency === 'transparent') o.f = 1;
  if (e.visibility === 'private' || e.visibility === 'confidential') o.v = 1;
  if (e.eventType && e.eventType !== 'default') o.x = e.eventType;
  if (e.reminders && !e.reminders.useDefault) o.m = (e.reminders.overrides || []).filter(x => x.method === 'popup').map(x => x.minutes);
  const g = (e.attendees || []).filter(x => !x.resource);
  if (g.length) o.g = g.slice(0, 60).map(x => ({ n: x.displayName || x.email || '', s: x.responseStatus, me: x.self ? 1 : 0, o: x.organizer ? 1 : 0 }));
  return o;
}

// ---- 寫 ----
const opt_ = q => ({ sendUpdates: q.n ? 'all' : 'none' });
const isDay_ = s => /^\d{4}-\d\d-\d\d$/.test(s);
const at_ = (s, z) => isDay_(s) ? { date: s, dateTime: null, timeZone: null } : { date: null, dateTime: s.length === 16 ? s + ':00' : s, timeZone: z };

/** 只帶有變的欄位。時間是當地的「年-月-日T時:分」，整天的事只有日期，結束日不含當天。 */
function body_(v, z) {
  const b = {};
  if ('t' in v) b.summary = v.t;
  if ('l' in v) b.location = v.l;
  if ('d' in v) b.description = v.d;
  if ('k' in v) b.colorId = v.k || null;
  if ('f' in v) b.transparency = v.f ? 'transparent' : 'opaque';
  if ('m' in v) b.reminders = v.m ? { useDefault: false, overrides: v.m.map(n => ({ method: 'popup', minutes: n })) } : { useDefault: true };
  if ('rr' in v) b.recurrence = v.rr.length ? v.rr : null;
  if (v.s) { b.start = at_(v.s, z); b.end = at_(v.e, z); }
  return b;
}

/** 新增時不能帶空值。 */
const full_ = b => { const o = {}; for (const k in b) if (b[k] !== null && b[k] !== undefined) o[k] = k === 'start' || k === 'end' ? full_(b[k]) : b[k]; return o; };

function patch_(b, c, id, opt) {
  const r = Calendar.Events.patch(b, c, id, opt);
  // 整天和有時間互換，萬一沒換成功就整筆重寫
  if (b.start && !!b.start.date !== !!r.start.date) {
    const e = Calendar.Events.get(c, id);
    e.start = full_(b.start); e.end = full_(b.end);
    return Calendar.Events.update(e, c, id, opt);
  }
  return r;
}

function add_(q) {
  const b = full_(body_(q.v, q.z));
  if (q.id) b.id = q.id;
  let e;
  try { e = Calendar.Events.insert(b, q.c, opt_(q)); }
  catch (x) { if (!q.id || !/already exists|duplicate|409/i.test(msg_(x))) throw x; e = Calendar.Events.get(q.c, q.id); }
  return { ev: slim_(e, q.c) };
}

// 日期的加減
const dplus_ = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dgap_ = (a, b) => Math.round((Date.parse(b.slice(0, 10) + 'T00:00:00Z') - Date.parse(a.slice(0, 10) + 'T00:00:00Z')) / 864e5);
const local_ = (t, z) => t.date || Utilities.formatDate(new Date(t.dateTime), z, "yyyy-MM-dd'T'HH:mm");
const DAYS_ = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const wday_ = d => new Date(d + 'T00:00:00Z').getUTCDay();

/** 整個系列往後挪幾天，規則裡寫死的星期、日期也要跟著挪。 */
function shiftRule_(rule, days, start) {
  if (!days || !/^RRULE:/.test(rule)) return rule;
  const d = start.slice(0, 10);
  return rule.replace(/BYDAY=([^;]+)/, (m, l) => 'BYDAY=' + l.split(',').map(x => {
    const g = x.match(/^(-?\d+)?([A-Z]{2})$/);
    if (!g) return x;
    if (g[1]) return (g[1] === '-1' ? '-1' : Math.ceil(+d.slice(8) / 7)) + DAYS_[wday_(d)];
    return DAYS_[(((DAYS_.indexOf(g[2]) + days) % 7) + 7) % 7];
  }).join(',')).replace(/BYMONTHDAY=\d+/, 'BYMONTHDAY=' + +d.slice(8)).replace(/BYMONTH=\d+/, 'BYMONTH=' + +d.slice(5, 7));
}

/** 從這一次開始切開：前半段到這一次之前為止。 */
function cutRule_(list, orig) {
  const until = orig.date ? dplus_(orig.date, -1).replace(/-/g, '') : new Date(Date.parse(orig.dateTime) - 1000).toISOString().replace(/[-:]|\.\d+/g, '');
  return list.map(r => /^RRULE:/.test(r) ? r.replace(/;?(COUNT|UNTIL)=[^;]*/g, '') + ';UNTIL=' + until : r);
}
const same_ = (a, b) => a.date ? a.date === b.date : !!b.dateTime && Date.parse(a.dateTime) === Date.parse(b.dateTime);

/** scope：one 只有這次、next 這次和以後、all 全部 */
function edit_(q) {
  const opt = opt_(q), v = q.v || {};
  let c = q.c;
  if (!q.r) {
    if (q.to && q.to !== c) { Calendar.Events.move(c, q.id, q.to, opt); c = q.to; }
    return { ev: slim_(Object.keys(v).length ? patch_(body_(v, q.z), c, q.id, opt) : Calendar.Events.get(c, q.id), c) };
  }
  if (q.scope === 'one') return { ev: slim_(patch_(body_(v, q.z), c, q.id, opt), c) };
  const m = Calendar.Events.get(c, q.r), inst = Calendar.Events.get(c, q.id), orig = inst.originalStartTime;
  if (q.scope === 'all' || same_(orig, m.start)) {
    const b = body_(v, q.z);
    if (v.s) {
      const z = m.start.timeZone || q.z, ms = local_(m.start, z), n = dgap_(local_(inst.start, q.z), v.s), s = dplus_(ms.slice(0, 10), n), e = dplus_(s, dgap_(v.s, v.e));
      b.start = at_(s + v.s.slice(10), q.z); b.end = at_(e + v.e.slice(10), q.z);
      if (!v.rr && n) b.recurrence = m.recurrence.map(r => shiftRule_(r, n, s));
    }
    if (q.to && q.to !== c) { Calendar.Events.move(c, q.r, q.to, opt); c = q.to; }
    patch_(b, c, q.r, opt);
    return { many: 1 };
  }
  // 這次和以後：先建後半段，再把前半段截短
  const keep = {};
  for (const k of ['summary', 'location', 'description', 'colorId', 'reminders', 'transparency', 'visibility', 'attendees', 'guestsCanModify', 'guestsCanInviteOthers', 'guestsCanSeeOtherGuests']) if (m[k] !== undefined) keep[k] = m[k];
  const s = v.s || local_(inst.start, q.z), e = v.e || local_(inst.end, q.z), n = dgap_(local_(orig, q.z), s);
  let rr = v.rr;
  if (!rr) {
    const before = (Calendar.Events.instances(c, q.r, { timeMax: orig.date ? orig.date + 'T00:00:00Z' : orig.dateTime, showDeleted: true, maxResults: 2500 }).items || []).filter(x => !same_(x.originalStartTime, orig)).length;
    rr = m.recurrence.map(r => shiftRule_(r.replace(/COUNT=(\d+)/, (x, k) => 'COUNT=' + Math.max(1, k - before)), n, s));
  }
  const b = Object.assign(keep, full_(body_(Object.assign({}, v, { s: s, e: e, rr: rr }), q.z)));
  if ('k' in v && !v.k) delete b.colorId;
  const made = Calendar.Events.insert(b, q.to || c, opt);
  try { Calendar.Events.patch({ recurrence: cutRule_(m.recurrence, orig) }, c, q.r, opt); }
  catch (x) { Calendar.Events.remove(q.to || c, made.id, { sendUpdates: 'none' }); throw x; }
  return { many: 1 };
}

function del_(q) {
  const opt = opt_(q);
  if (q.r && q.scope === 'next') {
    const m = Calendar.Events.get(q.c, q.r), orig = Calendar.Events.get(q.c, q.id).originalStartTime;
    if (!same_(orig, m.start)) {
      Calendar.Events.patch({ recurrence: cutRule_(m.recurrence, orig) }, q.c, q.r, opt);
      return { undo: { c: q.c, id: q.r, rr: m.recurrence } };
    }
  }
  const id = q.r && q.scope !== 'one' ? q.r : q.id;
  try { Calendar.Events.remove(q.c, id, opt); } catch (x) { if (!/deleted|gone|410|not found|404/i.test(msg_(x))) throw x; }
  return { undo: { c: q.c, id: id } };
}

/** 復原刪除。 */
function back_(q) {
  const b = q.rr ? { recurrence: q.rr } : { status: 'confirmed' };
  Calendar.Events.patch(b, q.c, q.id, { sendUpdates: 'none' });
  return { many: 1 };
}

function rsvp_(q) {
  const e = Calendar.Events.get(q.c, q.id), l = e.attendees || [], me = l.find(x => x.self);
  if (!me) throw new Error('這個行程沒有邀請你');
  me.responseStatus = q.s;
  return { ev: slim_(Calendar.Events.patch({ attendees: l }, q.c, q.id, { sendUpdates: 'all' }), q.c) };
}

// ---- 待辦（Google Tasks）：沒有加這個服務也能用行事曆 ----
const TODO_ = () => typeof Tasks !== 'undefined';
const due_ = d => d ? d + 'T00:00:00.000Z' : null;

function tlists_() {
  let page; const l = [];
  do { const r = Tasks.Tasklists.list({ maxResults: 100, pageToken: page }); l.push.apply(l, r.items || []); page = r.nextPageToken; } while (page);
  return l.map(x => ({ id: x.id, n: x.title }));
}

/** 只讀還沒做完的。 */
function todo_() {
  if (!TODO_()) return { ok: true, off: 1 };
  const lists = tlists_(), items = [];
  for (const l of lists) {
    let page;
    do {
      const r = Tasks.Tasks.list(l.id, { showCompleted: false, showAssigned: true, maxResults: 100, pageToken: page });
      for (const t of r.items || []) if (!t.deleted && t.status !== 'completed') items.push(tslim_(t, l.id));
      page = r.nextPageToken;
    } while (page);
  }
  return { ok: true, lists: lists, items: items };
}
const tslim_ = (t, c) => { const o = { id: t.id, c: c, t: t.title || '', due: (t.due || '').slice(0, 10) }; if (t.notes) o.d = t.notes; if (t.assignmentInfo) o.x = 1; return o; };

function tadd_(q) {
  const t = { title: q.v.t };
  if (q.v.due) t.due = due_(q.v.due);
  if (q.v.d) t.notes = q.v.d;
  return { ev: tslim_(Tasks.Tasks.insert(t, q.c), q.c) };
}

/** 只送有變的欄位。換清單要先在新的清單建好，才刪舊的。 */
function tedit_(q) {
  const v = q.v, t = {};
  if ('t' in v) t.title = v.t;
  if ('d' in v) t.notes = v.d;
  if ('due' in v) t.due = due_(v.due);
  if ('done' in v) { t.status = v.done ? 'completed' : 'needsAction'; if (!v.done) t.completed = null; }
  if (q.to && q.to !== q.c) {
    alone_(q.c, q.id);
    const old = Tasks.Tasks.get(q.c, q.id), n = { title: 't' in v ? v.t : old.title };
    const due = 'due' in v ? due_(v.due) : old.due, notes = 'd' in v ? v.d : old.notes;
    if (due) n.due = due;
    if (notes) n.notes = notes;
    const made = Tasks.Tasks.insert(n, q.to);
    Tasks.Tasks.remove(q.c, q.id);
    return { ev: tslim_(made, q.to) };
  }
  return { ev: tslim_(Tasks.Tasks.patch(t, q.c, q.id), q.c) };
}

/** 別人指派的、底下還有子工作的不刪，免得連帶刪到別的。 */
function alone_(c, id) {
  if (Tasks.Tasks.get(c, id).assignmentInfo) throw new Error('這件是別人指派的，請到 Google Tasks 處理');
  let page;
  do {
    const r = Tasks.Tasks.list(c, { showCompleted: false, maxResults: 100, pageToken: page });
    if ((r.items || []).some(t => t.parent === id)) throw new Error('這件底下還有子工作，請到 Google Tasks 處理');
    page = r.nextPageToken;
  } while (page);
}
function tdel_(q) { alone_(q.c, q.id); Tasks.Tasks.remove(q.c, q.id); return {}; }

// ---- 檢查：只用「栗子測試」日曆，做完會清掉 ----
function check_() {
  const z = 'Asia/Taipei', out = [], made = [];
  const all = Calendar.CalendarList.list({ maxResults: 250 }).items || [], had = all.find(c => c.summary === '栗子測試' && c.accessRole === 'owner');
  const c = had ? had.id : Calendar.Calendars.insert({ summary: '栗子測試', timeZone: z }).id;
  const today = Utilities.formatDate(new Date(), z, 'yyyy-MM-dd'), d = n => dplus_(today, n);
  const list = () => (Calendar.Events.list(c, { timeMin: d(0) + 'T00:00:00+08:00', timeMax: d(40) + 'T00:00:00+08:00', singleEvents: true, orderBy: 'startTime', maxResults: 2500 }).items || []).filter(e => /^栗子檢查/.test(e.summary)).map(e => slim_(e, c));
  const sig = () => list().map(e => dgap_(today, e.s) + '@' + (e.a ? '整天' : local_({ dateTime: e.s }, z).slice(11)) + e.t.slice(4)).join(' ');
  const want = (name, f, exp) => { let got; try { f(); got = sig(); } catch (x) { out.push([name, false, msg_(x)]); return; } out.push(got === exp ? [name, true] : [name, false, got || '空的']); };
  const q = o => Object.assign({ c: c, z: z }, o), nth = i => list()[i];
  const wipe = () => { const ids = new Set(list().map(e => e.r || e.id).concat(made)); ids.forEach(id => { try { Calendar.Events.remove(c, id); } catch (x) { /* 已經刪掉 */ } }); };
  wipe();
  try {
    want('新增重複行程', () => made.push(add_(q({ v: { t: '栗子檢查', s: d(1) + 'T10:00', e: d(1) + 'T11:00', rr: ['RRULE:FREQ=WEEKLY;COUNT=4'], m: [] } })).ev.id), '1@10:00 8@10:00 15@10:00 22@10:00');
    want('只改一次', () => { const e = nth(1); edit_(q({ id: e.id, r: e.r, scope: 'one', v: { s: d(9) + 'T13:00', e: d(9) + 'T14:00' } })); }, '1@10:00 9@13:00 15@10:00 22@10:00');
    want('改這次和以後', () => { const e = nth(2); edit_(q({ id: e.id, r: e.r, scope: 'next', v: { t: '栗子檢查乙' } })); }, '1@10:00 9@13:00 15@10:00乙 22@10:00乙');
    want('改全部', () => { const e = nth(3); edit_(q({ id: e.id, r: e.r, scope: 'all', v: { s: d(23) + 'T08:30', e: d(23) + 'T09:00' } })); }, '1@10:00 9@13:00 16@08:30乙 23@08:30乙');
    let u;
    want('刪除一次', () => { const e = nth(3); u = del_(q({ id: e.id, r: e.r, scope: 'one' })).undo; }, '1@10:00 9@13:00 16@08:30乙');
    want('復原刪除', () => back_(u), '1@10:00 9@13:00 16@08:30乙 23@08:30乙');
    want('改成整天', () => { const e = nth(0); edit_(q({ id: e.id, r: e.r, scope: 'one', v: { s: d(1), e: d(2) } })); }, '1@整天 9@13:00 16@08:30乙 23@08:30乙');
    want('全部刪除', () => { const l = list(); del_(q({ id: l[0].id, r: l[0].r, scope: 'all' })); del_(q({ id: l[2].id, r: l[2].r, scope: 'all' })); }, '');
  } finally { wipe(); }
  if (TODO_()) { try { todo_(); out.push(['讀取待辦', true]); } catch (x) { out.push(['讀取待辦', false, msg_(x)]); } }
  return out;
}
