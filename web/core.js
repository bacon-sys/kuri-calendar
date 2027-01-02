// 栗子行事曆的規則：日期、排版、重複、配色、撞期。畫面和測試用同一套。
(root => {
const MIN = 6e4, HOUR = 36e5, DAY = 864e5, WD = '日一二三四五六';
const pad = n => String(n).padStart(2, '0');

// ---- 日期：一律用 'YYYY-MM-DD' 字串，時間用毫秒 ----
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const ms = d => { const [y, m, q] = d.split('-').map(Number); return +new Date(y, m - 1, q); };
const plus = (d, n) => new Date(Date.parse(d + 'T00:00Z') + n * DAY).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / DAY);
const wday = d => new Date(d + 'T00:00Z').getUTCDay();
const num = d => +d.slice(8), mon = d => +d.slice(5, 7);
const hm = t => { const d = new Date(t); return `${d.getHours()}:${pad(d.getMinutes())}`; };
const hm0 = t => hm(t).padStart(5, '0');
const weekOf = (d, first = 0) => plus(d, -((wday(d) - first + 7) % 7));
const monthAdd = (d, n) => { const [y, m, q] = d.split('-').map(Number), e = new Date(y, m + n, 0).getDate(); return ymd(new Date(y, m - 1 + n, Math.min(q, e))); };
const md = d => `${mon(d)}/${num(d)}`;
const full = d => `${mon(d)} 月 ${num(d)} 日（${WD[wday(d)]}）`;

/** 畫面要畫哪一段：first 第一天、n 幾天、rows 幾列。 */
const span = (view, date, weeks, first) => {
  if (view === 'day') return { first: date, n: 1 };
  if (view === 'week') return { first: weekOf(date, first), n: 7 };
  if (view === 'weeks') return { first: weekOf(date, first), n: 7 * weeks };
  const a = weekOf(date.slice(0, 8) + '01', first), z = monthAdd(date.slice(0, 8) + '01', 1);
  return { first: a, n: Math.ceil(gap(a, z) / 7) * 7 };
};
const step = (view, date, weeks, dir) => view === 'day' ? plus(date, dir) : view === 'week' ? plus(date, 7 * dir) : view === 'weeks' ? plus(date, 7 * weeks * dir) : monthAdd(date.slice(0, 8) + '01', dir);
const title = (view, date, weeks, first) => {
  const s = span(view, date, weeks, first), z = plus(s.first, s.n - 1);
  if (view === 'day') return `${mon(date)} 月 ${num(date)} 日 星期${WD[wday(date)]}`;
  if (view === 'month') return `${date.slice(0, 4)} 年 ${mon(date)} 月`;
  return `${mon(s.first)} 月 ${num(s.first)} 日 – ${mon(z) === mon(s.first) ? '' : mon(z) + ' 月 '}${num(z)} 日`;
};
const months = (first, n) => { const o = [], z = plus(first, n - 1).slice(0, 7); let d = first.slice(0, 7) + '-01'; while (d.slice(0, 7) <= z) { o.push(d.slice(0, 7)); d = monthAdd(d, 1); } return o; };

// ---- 行程 ----
/** 窗口給的資料加上計算用的欄位：S、E 毫秒，ds、de 第一天和最後一天，bar 要不要畫成長條。 */
const ready = e => {
  const o = { ...e };
  if (e.a) { o.ds = e.s; o.de = e.e > e.s ? plus(e.e, -1) : e.s; o.S = ms(o.ds); o.E = ms(plus(o.de, 1)); o.bar = true; }
  else { o.S = Date.parse(e.s); o.E = Math.max(Date.parse(e.e), o.S); o.ds = ymd(o.S); o.de = o.E > o.S ? ymd(o.E - 1) : o.ds; o.bar = o.E - o.S >= DAY; if (!o.bar && o.de !== o.ds) o.over = true; }
  o.key = e.c + '|' + e.id;
  return o;
};
const order = (a, b) => a.S - b.S || b.E - a.E || (a.t < b.t ? -1 : 1);

/** 同一天裡：還沒做的待辦在最上面，做完的沉到最下面，行程照時間 */
const rank = e => (e.todo ? e.done ? 2 : 0 : 1), daily = (a, b) => rank(a) - rank(b) || order(a, b);

/** 一列七天：長條排進不重疊的層，其他照時間排在各天。 */
const week = (first, list, n = 7) => {
  const last = plus(first, n - 1), lanes = [], bars = [], days = Array.from({ length: n }, () => []);
  const on = list.filter(e => e.ds <= last && e.de >= first);
  for (const e of on.filter(e => e.bar).sort((a, b) => a.ds < b.ds ? -1 : a.ds > b.ds ? 1 : gap(b.ds, b.de) - gap(a.ds, a.de) || order(a, b))) {
    const a = Math.max(0, gap(first, e.ds)), z = Math.min(n - 1, gap(first, e.de)); let l = 0;
    while ((lanes[l] ??= []).some(([p, q]) => a <= q && z >= p)) l++;
    lanes[l].push([a, z]); bars.push({ e, a, z, l, pre: e.ds < first, post: e.de > last });
  }
  for (const e of on.filter(e => !e.bar).sort(daily)) { const i = gap(first, e.ds); if (i >= 0) days[i].push(e); }
  return { bars, days, depth: i => lanes.reduce((m, r, l) => r.some(([p, q]) => i >= p && i <= q) ? l + 1 : m, 0) };
};
/** 格子放不下時：先留最後一行給「還有幾件」。 */
const fit = (w, i, max, aside) => { // aside：「還有幾件」寫在日期旁邊，不佔一行
  const bars = w.bars.filter(b => i >= b.a && i <= b.z), all = bars.length + w.days[i].length, d = w.depth(i);
  if (d + w.days[i].length <= max) return { lanes: max, show: w.days[i].length, more: 0 };
  const lanes = aside ? max : Math.max(0, max - 1), show = Math.max(0, lanes - Math.min(d, lanes)), more = all - bars.filter(b => b.l < lanes).length - show;
  return { lanes, show, more };
};

/** 時間格：同一時段撞在一起的並排。回傳每件的第幾欄、共幾欄。 */
const columns = list => {
  const out = []; let pack = [], end = -Infinity;
  const flush = () => { const n = Math.max(0, ...pack.map(p => p.col + 1)); for (const p of pack) p.n = n; out.push(...pack); pack = []; };
  for (const e of [...list].sort(order)) {
    const z = Math.max(e.E, e.S + 20 * MIN); if (e.S >= end) { flush(); end = -Infinity; }
    const busy = new Set(pack.filter(p => p.z > e.S).map(p => p.col)); let col = 0; while (busy.has(col)) col++;
    pack.push({ e, col, z }); end = Math.max(end, z);
  }
  flush(); return out;
};

const dayList = (list, d) => { const l = list.filter(e => e.ds <= d && e.de >= d); return [...l.filter(e => e.bar).sort(order), ...l.filter(e => !e.bar).sort(daily)]; };
/** 撞期：同一天兩件有時間的事重疊。超過四小時的長活動不算，免得一直誤報。 */
const clash = (list, d) => { const l = list.filter(e => !e.bar && !e.todo && !e.f && e.ds === d && e.E - e.S <= 4 * HOUR && e.E > e.S).sort(order); for (let i = 1; i < l.length; i++) for (let j = 0; j < i; j++) if (l[i].S < l[j].E) return [l[j], l[i]]; return null; };
const part = t => { const d = new Date(t), h = d.getHours(), m = d.getMinutes(); return `${h < 5 ? '凌晨' : h < 11 ? '早上' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上'} ${h % 12 || 12}${m === 0 ? ' 點' : ':' + pad(m)}`; };

/** 栗子說的話。[] 裡是要上色的字。 */
/** 把一句話切成不會從中間斷開的小段：標點後、重點前、「」前可以換行，詞不會被拆開 */
const phrases = t => t.split(/(?<=[，。？、！])(?![。」])|(?=[[「])|(?<=\])(?=[^，。？、！\]「[]{4})/).filter(Boolean).reduce((l, p) => (l.length && l[l.length - 1].trim().length < 2 ? l[l.length - 1] += p : l.push(p), l), []);
const say = (list, d, now) => {
  const today = ymd(now), l = dayList(list, d), c = clash(list, d);
  if (d !== today) return c ? `${part(c[1].S)}，[2 件事]撞在一起喔。` : l.length ? `這天有 ${[[l.filter(e => !e.todo).length, '件事'], [l.filter(e => e.todo).length, '件待辦']].filter(x => x[0]).map(([n, w]) => `[${n} ${w}]`).join('、')}。` : '這天還沒有安排。';
  const c2 = c && c[1].E > now ? c : null, left = l.filter(e => e.todo && !e.done).length, next = l.find(e => !e.bar && !e.todo && e.S > now), at = l.find(e => !e.bar && !e.todo && e.S <= now && e.E > now), m = next ? Math.round((next.S - now) / MIN) : 0;
  if (next && m <= 30) return `再 [${Math.max(1, m)} 分鐘]就要「${cutText(next.t, 10)}」了。`;
  if (c2) return `${part(c2[1].S)}，[2 件事]撞在一起喔。`;
  if (next) return `下一件是 [${hm(next.S)}]「${cutText(next.t, 10)}」。`;
  if (left) return `今天還有 [${left} 件待辦]。`;
  if (at) return `這件忙完，[今天]就沒事了。`;
  return l.some(e => e.todo) && !l.some(e => !e.bar && !e.todo) ? '待辦都做完了，[辛苦了]。' : l.some(e => !e.bar) ? '今天的事都過去了，[辛苦了]。' : l.length ? `今天是「${cutText(l[0].t, 10)}」。` : '今天沒有安排，[慢慢來]。';
};
const cutText = (t, n) => { const a = [...(t || '沒有標題')]; return a.length > n ? a.slice(0, n).join('') + '…' : a.join(''); };

// ---- 待辦 ----
/** 排進日子裡的樣子：過了日期還沒做的跟著今天走，做完的留在做完那天；排在有時間的行程後面。 */
const task = (t, today) => { const late = !!t.due && t.due < today && !t.done, ds = t.done || (late ? today : t.due), S = ds ? ms(ds) + DAY - 1 : 0; return { ...t, todo: 1, key: 'todo|' + t.c + '|' + t.id, ds, de: ds, S, E: S, late }; };
const tasks = (items, did, box, today) => {
  let l = [...items, ...did.filter(d => !items.some(i => i.id === d.id))];
  for (const { q, ev } of box) { if (q.a === 'tadd') l = [...l, { ...ev, wait: 1 }]; else if (q.a === 'tdel') l = l.filter(t => t.id !== q.id); else if (q.a === 'tedit') l = l.map(t => t.id === q.id ? { ...t, ...ev, wait: 1 } : t); }
  return l.map(t => task(t, today));
};

// ---- 提醒 ----
/** 現在該響的：時間到了、還沒開始（或剛開始五分鐘內）、還沒響過。整天的事響到當天結束。 */
const ring = (list, calM, rung, now) => {
  const out = [];
  for (const e of list) for (const m of e.m ?? calM(e) ?? []) { const at = e.S - m * MIN, k = `${e.key}@${e.S}-${m}`; if (at <= now && at > now - 8 * DAY && now < (e.a ? e.E : e.S + 5 * MIN) && !rung[k]) out.push({ e, k, m, at }); }
  return out.sort((a, b) => a.e.S - b.e.S);
};
const until = (e, now) => { if (e.a) { const g = gap(ymd(now), e.ds); return g <= 0 ? '今天' : g === 1 ? '明天' : g === 2 ? '後天' : md(e.ds); } const n = Math.round((e.S - now) / MIN), g = gap(ymd(now), e.ds); return n <= 0 ? '現在開始' : n < 60 ? `${n} 分鐘後` : g === 0 ? `今天 ${hm(e.S)}` : g === 1 ? `明天 ${hm(e.S)}` : `${md(e.ds)} ${hm(e.S)}`; };

// ---- 重複 ----
const CODE = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], NTH = ['', '一', '二', '三', '四', '五'];
const ruleRead = list => {
  const r = (list || []).find(x => /^RRULE:/.test(x)); if (!r) return null;
  const p = Object.fromEntries(r.slice(6).split(';').map(x => x.split('='))), o = { f: p.FREQ, i: +p.INTERVAL || 1, by: p.BYDAY ? p.BYDAY.split(',') : [], md: p.BYMONTHDAY ? +p.BYMONTHDAY : 0, n: +p.COUNT || 0, u: p.UNTIL ? p.UNTIL.replace(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)Z)?.*/, (m, y, mo, d, h, mi, s) => h ? ymd(Date.UTC(y, mo - 1, d, h, mi, s)) : `${y}-${mo}-${d}`) : '' };
  o.odd = Object.keys(p).some(k => !['FREQ', 'INTERVAL', 'BYDAY', 'BYMONTHDAY', 'COUNT', 'UNTIL', 'WKST', 'BYMONTH'].includes(k)) || !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(o.f) || list.filter(x => /^RRULE:/.test(x)).length > 1;
  return o;
};
/** start 是第一次的日期；整天的事 UNTIL 只放日期。 */
const ruleMake = (o, allDay) => { if (!o) return []; const u = o.u ? allDay ? o.u.replace(/-/g, '') : new Date(ms(plus(o.u, 1)) - 1000).toISOString().replace(/[-:]|\.\d+/g, '') : ''; return ['RRULE:FREQ=' + o.f + (o.i > 1 ? ';INTERVAL=' + o.i : '') + (o.by.length ? ';BYDAY=' + o.by.join(',') : '') + (o.md ? ';BYMONTHDAY=' + o.md : '') + (o.n ? ';COUNT=' + o.n : u ? ';UNTIL=' + u : '')]; };
const nthOf = d => Math.ceil(num(d) / 7), isLast = d => mon(plus(d, 7)) !== mon(d);
const nthCode = d => (nthOf(d) > 4 ? -1 : nthOf(d)) + CODE[wday(d)];
const nthName = c => { const m = c.match(/^(-?\d+)([A-Z]{2})$/); return m ? `${m[1] === '-1' ? '最後一個' : '第' + NTH[m[1]] + '個'}星期${WD[CODE.indexOf(m[2])]}` : ''; };
const ruleText = (o, d) => {
  if (!o) return '不重複'; if (o.odd) return '特別的重複方式';
  const e = o.i > 1 ? `每 ${o.i} ` : '每', by = o.by.map(c => CODE.indexOf(c.slice(-2)));
  let t = o.f === 'DAILY' ? o.i > 1 ? `每 ${o.i} 天` : '每天' : o.f === 'WEEKLY' ? by.length === 5 && !by.includes(0) && !by.includes(6) && o.i === 1 ? '每個上班日' : `${o.i > 1 ? `每 ${o.i} 週的星期` : '每週'}${(by.length ? [...by].sort() : [wday(d)]).map(i => WD[i]).join('、')}` : o.f === 'MONTHLY' ? `${o.i > 1 ? `每 ${o.i} 個月` : '每月'}${o.by.length ? nthName(o.by[0]) : ` ${o.md || num(d)} 日`}` : `${o.i > 1 ? `每 ${o.i} 年` : '每年'} ${mon(d)} 月 ${num(d)} 日`;
  void e; return t + (o.n ? `，共 ${o.n} 次` : o.u ? `，到 ${Number(o.u.slice(0, 4))}/${md(o.u)}` : '');
};
/** 整個系列挪幾天，規則裡寫死的星期、日期也跟著挪（和 Code.gs 同一套）。 */
const ruleShift = (rule, days, d) => !days || !rule ? rule : rule.replace(/BYDAY=([^;]+)/, (m, l) => 'BYDAY=' + l.split(',').map(x => { const g = x.match(/^(-?\d+)?([A-Z]{2})$/); if (!g) return x; if (g[1]) return (g[1] === '-1' ? '-1' : Math.ceil(num(d) / 7)) + CODE[wday(d)]; return CODE[(((CODE.indexOf(g[2]) + days) % 7) + 7) % 7]; }).join(',')).replace(/BYMONTHDAY=\d+/, 'BYMONTHDAY=' + num(d)).replace(/BYMONTH=\d+/, 'BYMONTH=' + mon(d));
/** 在這一次之前結束。orig 是這一次原本的時間，整天的事是當天的 UTC 零點。 */
const ruleCut = (rule, orig, allDay) => rule.replace(/;?(COUNT|UNTIL)=[^;]*/g, '').replace(/^;/, '') + ';UNTIL=' + (allDay ? new Date(orig - DAY).toISOString().slice(0, 10).replace(/-/g, '') : new Date(orig - 1000).toISOString().replace(/[-:]|\.\d+/g, ''));
const R = (f, by = [], x = {}) => ({ f, i: 1, by, md: 0, n: 0, u: '', ...x });
const ruleList = d => [['', null], ['DAILY', R('DAILY')], ['WEEKLY', R('WEEKLY', [CODE[wday(d)]])], ['WORK', R('WEEKLY', CODE.slice(1, 6))], ['MONTHLY', R('MONTHLY', [], { md: num(d) })], ['NTH', R('MONTHLY', [nthCode(d)])], ['YEARLY', R('YEARLY')]];
const ruleSame = (a, b, d) => (a ? ruleText(a, d) : '') === (b ? ruleText(b, d) : '');

// ---- 顏色：名稱、白天、晚上 ----
const INK = { moss: ['苔綠', '#56762F', '#B5D18A'], blue: ['湖藍', '#35688A', '#93C6E6'], rose: ['玫瑰', '#B04A70', '#F2A9C2'], clay: ['陶土', '#B3591A', '#F5B277'], grape: ['葡萄', '#7455A0', '#C9B0EE'], red: ['山櫻紅', '#A8322A', '#FFAA9C'], teal: ['松石', '#24756C', '#8AD3C8'], gold: ['蜂蜜', '#8A6A00', '#EBCB6B'], slate: ['石板', '#5B6470', '#BFC8D4'], cocoa: ['可可', '#7A4B2A', '#D9B08C'], indigo: ['夜藍', '#4555A5', '#AEB9F5'], coral: ['珊瑚', '#B4493A', '#F7B3A4'] };
// Google 行程自己的顏色（1 到 11）
const OWN = { 1: 'indigo', 2: 'moss', 3: 'grape', 4: 'coral', 5: 'gold', 6: 'clay', 7: 'blue', 8: 'slate', 9: 'indigo', 10: 'teal', 11: 'red' };
const PICK = { moss: '2', grape: '3', coral: '4', gold: '5', clay: '6', blue: '7', slate: '8', indigo: '9', teal: '10', red: '11' };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const hue = h => { const [r, g, b] = rgb(h), x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n; if (d < .08) return -1; const t = x === r ? (g - b) / d % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return (t * 60 + 360) % 360; };
/** 沒選過顏色的日曆，挑和 Google 最接近、而且還沒被用掉的。 */
/** 看日曆的名字猜圖示，猜不到就用星星；主要日曆是旗子 */
const mark = (n, main) => (/課表|課程表|功課/.test(n) ? 'book' : /線上|直播/.test(n) ? 'desk' : /會議|研習/.test(n) ? 'talk' : /家庭|家人|家裡|我家/.test(n) ? 'home' : /校/.test(n) ? 'school' : /節慶|假日|節日/.test(n) ? 'lamp' : main || /活動/.test(n) ? 'flag' : 'star');
const tint = (cals, picked = {}) => {
  const out = {}, used = new Set(); for (const c of cals) if (INK[picked[c.id]]) { out[c.id] = picked[c.id]; used.add(picked[c.id]); }
  for (const c of cals) { if (out[c.id]) continue; const h = /^#[0-9a-f]{6}$/i.test(c.bg) ? hue(c.bg) : -1, far = k => { const q = hue(INK[k][1]); return (k === 'slate' ? h < 0 ? 0 : 200 : h < 0 ? 300 : Math.min(Math.abs(q - h), 360 - Math.abs(q - h))) + (used.has(k) ? 75 : 0) + (['coral', 'cocoa', 'indigo'].includes(k) ? 30 : 0); }; out[c.id] = Object.keys(INK).sort((a, b) => far(a) - far(b))[0]; used.add(out[c.id]); }
  return out;
};

// ---- 還沒送到 Google 的改動，先疊在畫面上 ----
const hit = (op, e) => { const q = op.q; if (e.c !== q.c) return false; if (e.id === q.id) return true; return !!q.r && e.r === q.r && (q.scope === 'all' || (q.scope === 'next' && e.S >= op.S)); };
const layer = (base, box) => {
  let l = base;
  for (const op of box) {
    const q = op.q;
    if (q.a === 'add') { if (!l.some(e => e.id === q.id)) l = [...l, ready({ ...op.ev, wait: 1 })]; }
    else if (q.a === 'del') l = l.filter(e => !hit(op, e));
    else if (q.a === 'edit') l = l.map(e => { if (!hit(op, e)) return e; const { s, e: z, a, ...v } = op.ev; return ready(e.id === q.id ? { ...strip(e), ...op.ev, wait: 1 } : { ...strip(e), ...v, id: e.id, wait: 1 }); });
    else if (q.a === 'rsvp') l = l.map(e => hit(op, e) ? { ...e, wait: 1, g: e.g?.map(g => g.me ? { ...g, s: q.s } : g) } : e);
  }
  return l;
};
const strip = e => { const { S, E, ds, de, bar, over, key, ...o } = e; return o; };
/** 重新抓到一段之後：這一段裡舊的全部換掉。 */
const merge = (base, got, from, to, skip = new Set()) => { const k = new Set(got.map(e => e.key)); return [...base.filter(e => !k.has(e.key) && (skip.has(e.c) || e.E <= from || e.S >= to)), ...got]; };

/** 備註可能是 Google 存的 HTML：只留文字和換行。 */
const words = h => /<[a-z!/][^>]*>|&[a-z#0-9]+;/i.test(h || '') ? h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, '\n').replace(/<li[^>]*>/gi, '・').replace(/<wbr[^>]*>/gi, '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim() : h || '';
const remind = (n, allDay) => allDay && n % 1440 ? (() => { const d = Math.ceil(n / 1440), m = d * 1440 - n; return `${d === 1 ? '前一天' : d % 7 === 0 ? `${d / 7} 週前` : `${d} 天前`} ${Math.floor(m / 60)}:${pad(m % 60)}`; })() : n === 0 ? '準時' : n % 10080 === 0 ? `${n / 10080} 週前` : n % 1440 === 0 ? `${n / 1440} 天前` : n % 60 === 0 ? `${n / 60} 小時前` : `${n} 分鐘前`;

/** Google 接受自己取的編號：0-9 和 a-v。 */
const newId = (rnd = n => crypto.getRandomValues(new Uint8Array(n))) => 'kuri' + [...rnd(22)].map(b => '0123456789abcdefghijklmnopqrstuv'[b & 31]).join('');
const okUrl = u => /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]{20,}\/exec$/.test(u);

root.Core = { ruleShift, ruleCut, task, tasks, ring, until, MIN, HOUR, DAY, WD, CODE, INK, OWN, PICK, pad, ymd, ms, plus, gap, wday, num, mon, hm, hm0, md, full, weekOf, monthAdd, span, step, title, months, ready, strip, order, week, fit, columns, dayList, clash, part, say, cutText, ruleRead, ruleMake, ruleText, ruleList, ruleSame, nthCode, isLast, mark, phrases, tint, layer, hit, merge, words, remind, newId, okUrl };
})(typeof module !== 'undefined' ? module.exports : self);
