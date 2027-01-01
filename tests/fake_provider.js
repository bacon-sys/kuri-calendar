// 假的手機日曆資料庫（CalendarContract 的樣子），瀏覽器和 node 都能用
(root => {
const DAY = 864e5, OFF = 8 * 36e5, CODE = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const len = w => { const m = String(w.duration || '').match(/^P(?:(\d+)D)?(?:T?(\d+)S)?$/); return m ? (+m[1] || 0) * DAY + (+m[2] || 0) * 1000 : w.dtend - w.dtstart; };
const starts = w => {
  const p = Object.fromEntries(w.rrule.split(';').map(x => x.split('='))), L = w.allDay ? 0 : OFF, s = w.dtstart, d0 = Math.floor((s + L) / DAY) * DAY, tod = s + L - d0, i = +p.INTERVAL || 1, by = p.BYDAY?.split(','), out = [], b = new Date(s + L);
  const u = p.UNTIL ? p.UNTIL.length === 8 ? Date.parse(p.UNTIL.replace(/(....)(..)(..)/, '$1-$2-$3') + 'T23:59Z') : Date.parse(p.UNTIL.replace(/(....)(..)(..)T(..)(..)(..)Z/, '$1-$2-$3T$4:$5:$6Z')) : Infinity, push = d => { const t = d + tod - L; if (t >= s && t <= u && out.length < (+p.COUNT || 400)) out.push(t); };
  if (p.FREQ === 'DAILY') for (let k = 0; k < 400; k += i) push(d0 + k * DAY);
  if (p.FREQ === 'WEEKLY') for (let k = 0; k < 120; k += i) for (let q = 0; q < 7; q++) if ((by || [CODE[b.getUTCDay()]]).includes(CODE[q])) push(d0 + (k * 7 + q - b.getUTCDay()) * DAY);
  if (p.FREQ === 'MONTHLY') for (let k = 0; k < 24; k += i) { const y = b.getUTCFullYear(), m = b.getUTCMonth() + k; if (by) { const g = by[0].match(/^(-?\d+)(..)$/); let n = 0; for (let d = Date.UTC(y, m, 1); new Date(d).getUTCMonth() === m % 12; d += DAY) if (CODE[new Date(d).getUTCDay()] === g[2] && ++n === +g[1]) push(d); } else push(Date.UTC(y, m, +p.BYMONTHDAY || b.getUTCDate())); }
  if (p.FREQ === 'YEARLY') for (let k = 0; k < 3; k++) push(Date.UTC(b.getUTCFullYear() + k, b.getUTCMonth(), b.getUTCDate()));
  return out.filter(t => !String(w.exdate || '').split(',').includes(new Date(t).toISOString().replace(/[-:]|\.\d+/g, '').slice(0, w.allDay ? 8 : 16)));
};
const ALLOW = ['title', 'eventLocation', 'description', 'eventColor_index', 'dtstart', 'duration', 'allDay', 'eventTimezone', 'availability', 'hasAlarm', 'originalInstanceTime', 'eventStatus', 'rrule', 'accessLevel'];
root.FakeProvider = () => {
  const cals = [], rows = []; let seq = 100, perm = true; const J = f => (...a) => { try { return JSON.stringify(f(...a) ?? {}); } catch (x) { return JSON.stringify({ err: x.message }); } };
  const R = id => rows.find(r => r._id === id && !r.deleted) || (() => { throw new Error('Not Found'); })(), W = c => { const k = cals.find(q => q.id === c); if (!k || k.lv < 500) throw new Error('writer access'); };
  const ok = r => { if (!r.eventTimezone) throw new Error('no timezone'); if (r.dtstart === undefined) throw new Error('DTSTART'); if (r.rrule && (!r.duration || r.dtend)) throw new Error('recurring needs duration only'); if (!r.rrule && (!r.dtend || r.duration)) throw new Error('single needs dtend only'); if (r.allDay && (r.dtstart % DAY || r.eventTimezone !== 'UTC')) throw new Error('allDay must be UTC midnight'); if (len(r) < 0) throw new Error('range is empty'); };
  const view = (r, b) => ({ ev: r._id, b, e: b + len(r), t: r.title, l: r.eventLocation, d: r.description, ad: !!r.allDay, ck: r.eventColor_index, c: r.calendar_id, rr: r.rrule, oi: r.original_id, ot: r.originalInstanceTime, av: r.availability || 0, al: 0, m: r.m, g: r.g });
  const N = {
    calendars: J(() => cals), perm: () => perm,
    instances: J((a, z, q) => rows.filter(r => !r.deleted && r.eventStatus !== 2).flatMap(r => r.rrule ? starts(r).filter(t => !rows.some(x => !x.deleted && x.original_id === r._id && x.originalInstanceTime === t)).map(t => view(r, t)) : [view(r, r.dtstart)]).filter(i => i.b - (i.ad ? OFF : 0) < z && i.e - (i.ad ? OFF : 0) > a && (!q || (i.t + (i.l || '') + (i.d || '')).includes(q))).sort((x, y) => x.b - y.b)),
    row: J(id => { const r = R(id); return { id, c: r.calendar_id, t: r.title, l: r.eventLocation, d: r.description, b: r.dtstart, e: r.dtend, du: r.duration, ad: !!r.allDay, tz: r.eventTimezone, rr: r.rrule, ex: r.exdate, sy: r.sy ? 1 : 0, ck: r.eventColor_index, av: r.availability || 0, al: 0, ot: r.originalInstanceTime, oi: r.original_id, m: r.m, guests: (r.g || []).length }; }),
    exceptions: J(id => rows.filter(r => !r.deleted && r.original_id === id).map(r => ({ id: r._id, ot: r.originalInstanceTime, st: r.eventStatus }))),
    insert: J((v, m) => { v = JSON.parse(v); W(v.calendar_id); ok(v); const r = { _id: ++seq, ...v, m: JSON.parse(m) }; rows.push(r); return { id: r._id }; }),
    update: J((id, v, m) => { const r = R(id), n = { ...r }; W(r.calendar_id); v = JSON.parse(v); for (const k in v) if (v[k] === null) delete n[k]; else n[k] = v[k]; if (n.eventStatus !== 2) ok(n); for (const k in r) delete r[k]; Object.assign(r, n); if (m) r.m = JSON.parse(m); return {}; }),
    exception: J((id, v, m) => { const o = R(id); W(o.calendar_id); if (!o.sy) throw new Error('還沒同步過，其他幾次會消失'); v = JSON.parse(v); for (const k in v) if (!ALLOW.includes(k)) throw new Error('not allowed in exception: ' + k); if (!starts(o).includes(v.originalInstanceTime)) throw new Error('no such instance'); const { rrule, duration, ...b } = o, n = { ...b, _id: ++seq, dtstart: v.originalInstanceTime, original_id: id, duration, ...v }; n.dtend = n.dtstart + len(n); delete n.duration; n.m = m ? JSON.parse(m) : o.m; for (const k in n) if (n[k] === null) delete n[k]; rows.push(n); return { id: n._id }; }),
    remove: J(id => { const r = R(id); W(r.calendar_id); r.deleted = 1; for (const x of rows) if (x.original_id === id) x.deleted = 1; return {}; }), attend: J((id, s) => { R(id).g = R(id).g.map(g => g.me ? { ...g, s: ['', 'accepted', 'declined', '', 'tentative'][s] } : g); return {}; }),
    sync: () => {}, prefs: t => { N.sent = JSON.parse(t); }, askPerm: () => { perm = true; root.kuriPerm?.(true); }, bars: () => {}, ready: () => {}, notifyOn: () => true, askNotify: () => root.kuriNotify?.(true), tryBell: () => { N.tried = 1; }, pin: k => { N.pinned = k; return true; }, openSettings: () => {}, version: () => '1.0',
  };
  const cal = (n, color, lv = 700, more) => { const c = { id: cals.length + 1, n, g: n + '@g', lv, color, vis: 1, prim: 0, goo: 1, ...more }; cals.push(c); return c.id; };
  const ms = s => s.length === 10 ? Date.parse(s + 'T00:00Z') : Date.parse(s + '+08:00');
  const add = (c, title, s, e, rrule, more) => { const r = { _id: ++seq, calendar_id: cals.find(k => k.n === c).id, title, dtstart: ms(s), allDay: s.length === 10 ? 1 : 0, eventTimezone: s.length === 10 ? 'UTC' : 'Asia/Taipei', m: [1440], sy: 1, ...(rrule ? { rrule, duration: s.length === 10 ? `P${(ms(e) - ms(s)) / DAY}D` : `P${(ms(e) - ms(s)) / 1000}S` } : { dtend: ms(e) }), ...more }; rows.push(r); return r; };
  return { N, cals, rows, cal, add, deny: () => { perm = false; } };
};
})(typeof module !== 'undefined' ? module.exports : self);
