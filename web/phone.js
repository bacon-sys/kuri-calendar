// 手機版：行程直接讀寫手機裡已經同步的 Google 日曆。N 是 App 提供的幾個基本動作（Cal.java），規則都在這裡。
(root => {
const C = root.Core || require('./core.js').Core, RR = 'RRULE:';
const make = (N, box = root.localStorage) => {
  const get = (f, ...a) => { const r = JSON.parse(N[f](...a)); if (r && r.err) throw new Error(r.err); return r; };
  const load = (k, d) => { try { return JSON.parse(box.getItem(k)) ?? d; } catch { return d; } }, save = (k, v) => box.setItem(k, JSON.stringify(v));
  let def = [1440]; // 新行程沒有指定提醒時用的
  const utc = d => Date.parse(d + 'T00:00:00Z'), day = t => new Date(t).toISOString().slice(0, 10);
  const loc = (t, all) => all ? day(t) : `${C.ymd(t)}T${C.hm0(t)}`;

  const slim = i => {
    const o = { id: i.oi || !i.rr ? String(i.ev) : `${i.ev}@${i.b}`, c: String(i.c), t: i.t || '', m: i.m || [] };
    if (i.ad) { o.a = 1; o.s = day(i.b); o.e = day(Math.max(i.e, i.b + C.DAY)); } else { o.s = new Date(i.b).toISOString(); o.e = new Date(i.e).toISOString(); }
    if (i.oi || i.rr) o.r = String(i.oi || i.ev);
    if (i.l) o.l = i.l; if (i.d) o.d = i.d; if (i.ck) o.k = String(i.ck); if (i.av === 1) o.f = 1; if (i.al === 2) o.v = 1;
    if (i.g?.length) o.g = i.g;
    return o;
  };
  const cals = () => get('calendars').map(c => ({ id: String(c.id), g: c.g || '', n: c.n || c.g || '日曆', w: c.lv >= 500 ? 1 : 0, bg: c.color || '', on: c.vis ? 1 : 0, p: c.prim ? 1 : 0, m: def }));
  const list = (from, to, text = '') => get('instances', +new Date(from), +new Date(to), text);
  const look = (id, t) => { const i = list(t - 1, t + 1).find(i => String(i.ev) === String(id)) || list(t - C.DAY, t + C.DAY).find(i => String(i.ev) === String(id)); return i && slim(i); };

  /** 把畫面上的欄位換成手機日曆的欄位。rule：這一筆本身會重複（要用長度，不用結束時間）。 */
  const time = (s, e, rule, z) => { const all = s.length === 10, b = all ? utc(s) : +new Date(s), x = all ? utc(e) : +new Date(e); return { dtstart: b, ...(rule ? { duration: all ? `P${Math.round((x - b) / C.DAY)}D` : `P${Math.round((x - b) / 1000)}S`, dtend: null } : { dtend: x, duration: null }), allDay: all ? 1 : 0, eventTimezone: all ? 'UTC' : z }; };
  const words = v => ({ ...('t' in v && { title: v.t }), ...('l' in v && { eventLocation: v.l || null }), ...('d' in v && { description: v.d || null }), ...('k' in v && { eventColor_index: v.k || null }), ...('f' in v && { availability: v.f ? 1 : 0 }) });
  const bells = v => 'm' in v ? JSON.stringify(v.m || def) : '';
  const first = v => v.rr?.length ? v.rr[0].replace(RR, '') : '';
  const put = (c, vals, m) => get('insert', JSON.stringify(Object.fromEntries(Object.entries({ ...vals, calendar_id: +c }).filter(([, x]) => x !== null && x !== undefined))), JSON.stringify(m)).id;
  const set = (id, vals, m = '') => get('update', +id, JSON.stringify(vals), m);
  /** 既有的一筆，抄成可以重新建立的樣子。 */
  const copy = w => ({ title: w.t, eventLocation: w.l, description: w.d, eventColor_index: w.ck, availability: w.av, accessLevel: w.al, allDay: w.ad ? 1 : 0, eventTimezone: w.tz, dtstart: w.b, ...(w.rr ? { rrule: w.rr, duration: w.du, exdate: w.ex } : { dtend: w.e }) });
  const long = w => w.e ? w.e - w.b : (() => { const m = String(w.du || '').match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/); return m ? ((+m[1] || 0) * 7 + (+m[2] || 0)) * C.DAY + (+m[3] || 0) * C.HOUR + (+m[4] || 0) * C.MIN + (+m[5] || 0) * 1000 : C.HOUR; })();
  const split = id => { const [ev, at] = String(id).split('@'); return { ev: +ev, at: at ? +at : 0 }; };

  const add = q => {
    const v = q.v, rule = first(v), id = put(q.c, { ...words(v), ...time(v.s, v.e, !!rule, q.z), ...(rule && { rrule: rule }) }, v.m || def);
    return rule ? { many: 1 } : { ev: look(id, v.s.length === 10 ? utc(v.s) + 1 : +new Date(v.s)) };
  };
  const moveTo = (w, to, vals, m) => { const id = put(to, { ...copy(w), ...vals }, m ? JSON.parse(m) : w.m); get('remove', w.id); return id; };
  const edit = q => {
    const v = q.v || {}, { ev, at } = split(q.id), m = bells(v), rule = first(v);
    if (!q.r) {
      const w = get('row', ev), b = v.s || loc(w.b, w.ad), e = v.e || loc(w.b + long(w), w.ad), vals = { ...words(v), ...((v.s || rule) && time(b, e, !!rule, v.s || !w.tz ? q.z : w.tz)), ...(rule && { rrule: rule }) };
      let id = ev; if (q.to && q.to !== q.c) id = moveTo(w, q.to, vals, m); else set(ev, vals, m);
      if (rule) return { many: 1 }; const t = vals.dtstart ?? w.b; return { ev: look(id, t + 1) };
    }
    if (q.scope === 'one') {
      if (!at) { set(ev, { ...words(v), ...(v.s && time(v.s, v.e, false, q.z)) }, m); const w = get('row', ev); return { ev: look(ev, w.b + 1) }; }
      const t = v.s ? time(v.s, v.e, true, q.z) : {}; delete t.dtend; get('exception', ev, JSON.stringify({ ...words(v), ...t, originalInstanceTime: at }), m); return { many: 1 };
    }
    const w = get('row', +q.r), one = at ? null : get('row', ev), orig = at || one.ot, now = at || one.b, len = long(at ? w : one), s = v.s || loc(now, w.ad), e = v.e || loc(now + len, w.ad);
    if (q.scope === 'all' || orig === w.b) {
      const vals = { ...words(v), ...(rule && { rrule: rule }) };
      if (v.rr && !rule) Object.assign(vals, { rrule: null }, !v.s && time(loc(w.b, w.ad), loc(w.b + long(w), w.ad), false, w.tz));
      if (v.s) { const n = C.gap(loc(now, w.ad).slice(0, 10), s.slice(0, 10)), a = C.plus(loc(w.b, w.ad).slice(0, 10), n), z = C.plus(a, C.gap(s.slice(0, 10), e.slice(0, 10))); Object.assign(vals, time(a + s.slice(10), z + e.slice(10), !(v.rr && !rule), q.z)); if (!v.rr && n) vals.rrule = C.ruleShift(w.rr, n, a); }
      if (q.to && q.to !== q.c) moveTo(w, q.to, vals, m); else set(w.id, vals, m);
      return { many: 1 };
    }
    // 這次和以後：先建後半段，再把前半段截短
    let rr = v.rr ? rule : C.ruleShift(w.rr, C.gap(loc(orig, w.ad).slice(0, 10), s.slice(0, 10)), s.slice(0, 10));
    if (!v.rr && /COUNT=/.test(rr)) { const gone = get('exceptions', w.id).map(x => x.ot), seen = list(w.b, orig).filter(i => !i.oi && i.ev === w.id && i.b < orig).length + gone.filter(t => t < orig).length; rr = rr.replace(/COUNT=(\d+)/, (x, k) => 'COUNT=' + Math.max(1, k - seen)); }
    const id = put(q.to || q.c, { ...copy(w), exdate: null, ...words(v), ...time(s, e, !!rr, v.s ? q.z : w.tz), ...(rr ? { rrule: rr } : { rrule: null }) }, m ? JSON.parse(m) : w.m);
    try { set(w.id, { rrule: C.ruleCut(w.rr, orig, w.ad) }); } catch (x) { get('remove', id); throw x; }
    for (const x of get('exceptions', w.id)) if (x.ot >= orig) get('remove', x.id);
    return { many: 1 };
  };
  const del = q => {
    const { ev, at } = split(q.id);
    if (q.r && q.scope === 'one') { const id = at ? get('exception', ev, JSON.stringify({ originalInstanceTime: at, eventStatus: 2 }), '').id : (set(ev, { eventStatus: 2 }), ev); return { undo: { c: q.c, id: String(id), st: 1 } }; }
    const w = get('row', q.r ? +q.r : ev);
    if (q.r && q.scope === 'next') { const orig = at || get('row', ev).ot; if (orig !== w.b) { set(w.id, { rrule: C.ruleCut(w.rr, orig, w.ad) }); for (const x of get('exceptions', w.id)) if (x.ot >= orig) get('remove', x.id); return { undo: { c: q.c, id: String(w.id), rr: w.rr } }; } }
    get('remove', w.id); return w.guests ? {} : { undo: { c: q.c, id: String(w.id), re: copy(w), m: w.m } };
  };
  const back = q => { if (q.re) put(q.c, q.re, q.m); else if (q.rr) set(+q.id, { rrule: q.rr }); else set(+q.id, { eventStatus: 1 }); return { many: 1 }; };
  const WRITE = { add, edit, del, back, rsvp: q => { get('attend', split(q.id).ev, { accepted: 1, declined: 2, tentative: 4 }[q.s]); return { many: 1 }; } };
  const call = async q => {
    if (q.a === 'hi') return { ok: true, cals: cals(), prefs: load('kuri-prefs', {}) };
    if (q.a === 'pull' || q.a === 'find') { const skip = new Set(q.skip || []), on = new Set(cals().map(c => c.id)); return { ok: true, cals: cals(), prefs: load('kuri-prefs', {}), bad: {}, events: list(q.from, q.to, q.q || '').map(slim).filter(e => !skip.has(e.c) && on.has(e.c)) }; }
    if (q.a === 'get') { const r = get('row', +q.id).rr; return { ok: true, rr: r ? [RR + r] : [] }; }
    if (q.a === 'prefs') { save('kuri-prefs', q.prefs); return { ok: true }; }
    if (!WRITE[q.a]) throw new Error('手機上用不到這個');
    const did = load('kuri-ops', []), had = did.find(x => x[0] === q.o); if (q.o && had) return had[1]; // 寫到一半被關掉，重開時不會做兩次
    const r = { ok: true, ...WRITE[q.a](q) }; if (q.o) save('kuri-ops', [...did, [q.o, r]].slice(-20)); return r;
  };
  return { call, cals, setDefault: m => { def = m; }, N };
};
root.Phone = { make };
if (root.KuriCal) root.KuriPhone = make(root.KuriCal);
})(typeof module !== 'undefined' ? module.exports : self);
