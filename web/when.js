// 從一句話裡找出日期和時間（和栗子待辦同一套），行事曆另外多認得「幾點到幾點」。
(root => {
const MIN = 6e4, DAY = 864e5, hm = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const on = (t, plus, mins) => { const d = day0(t); d.setDate(d.getDate() + plus); d.setMinutes(mins); return +d; };
const gap = (t, now) => Math.round((day0(t) - day0(now)) / DAY);
const WD = '日一二三四五六', SET = { am: '08:00', eve: '17:30', pm: '20:00' };

// ---- 從句子裡找時間 ----
const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const num = t => { if (/^\d+$/.test(t)) return +t; if (!t.includes('十')) return t.length === 1 ? CN[t] : NaN; const [a, b] = t.split('十'); return (a ? CN[a] : 1) * 10 + (b ? CN[b] : 0); };
const N = '(\\d{1,2}|[一二兩三四五六七八九]?十[一二三四五六七八九]?|[一二兩三四五六七八九])';
const PERIOD = { 凌晨: 'dawn', 半夜: 'late', 清晨: 'am', 早上: 'am', 早晨: 'am', 上午: 'am', 中午: 'noon', 下午: 'pm', 傍晚: 'eve', 晚上: 'night', 夜裡: 'night' };

const parse = (text, now, set = SET) => {
  let rest = ' ' + text.replace(/[０-９：]/g, c => c === '：' ? ':' : String.fromCharCode(c.charCodeAt(0) - 65248)) + ' ', at = 0;
  const cut = (re, ok = () => true) => { const g = new RegExp(re, 'g'); let m; while ((m = g.exec(rest))) { if (ok(m, rest[m.index - 1] ?? '', rest[m.index + m[0].length] ?? '')) { rest = rest.slice(0, m.index) + '\u0001' + rest.slice(m.index + m[0].length); return m; } if (!m[0]) g.lastIndex++; } return null; };
  const tidy = () => rest.replace(/^[\s\u0001,，、。.:：;；的]+|[\s\u0001,，、。:：;；]+$/g, '').replace(/\s*[在於]?\u0001+(?:之前|以前|的時候|前|要|的)?\s*/g, (m, i, all) => /[A-Za-z0-9]/.test(all[i - 1] ?? '') ? ' ' : '').replace(/^(?:請)?(?:提醒我|叫我|記得)(?=.)/, '').replace(/^要(?=[^是求])/, '').trim();
  const out = (t, more) => { const title = tidy(); return title ? { t: title, at: t, ...more } : { t: text.trim(), at: t, ...more }; };
  let m;
  // 多久以後
  if ((m = cut('(?:再過|過)?(半|' + N.slice(1, -1) + ')\\s*(個半|個)?\\s*(分鐘|小時|鐘頭)(?:之後|以後|後)'))) {
    const n = m[1] === '半' ? .5 : num(m[1]) + (m[2] === '個半' ? .5 : 0), t = now + n * (m[3] === '分鐘' ? MIN : 60 * MIN);
    return Number.isFinite(n) && n > 0 ? out(Math.floor(t / MIN) * MIN) : { t: text.trim(), at: 0 };
  }
  // 哪一天
  let plus = null, per = null, fix = false;
  const today = new Date(now), wd = c => c === '末' ? 6 : c === '天' ? 0 : WD.indexOf(c);
  if ((m = cut('大後天|後天|今早|今晚|明早|明晚|明天|明日|今天|今日'))) { plus = { 今: 0, 明: 1, 後: 2, 大: 3 }[m[0][0]]; if (/早$/.test(m[0])) per = 'am'; if (/晚$/.test(m[0])) per = 'night'; }
  if (plus === null && (m = cut(N + '\\s*(?:個)?(天|週|星期|禮拜)(?:之後|以後|後)'))) plus = num(m[1]) * (m[2] === '天' ? 1 : 7);
  if (plus === null && (m = cut('(下下|下)(?:個)?(?:週|周|星期|禮拜)([一二三四五六日天末])'))) { const w = wd(m[2]); plus = (w || 7) - (today.getDay() || 7) + (m[1] === '下' ? 7 : 14); }
  if (plus === null && (m = cut('下(?:個)?(?:週|周|星期|禮拜)(?![一二三四五六日天末])'))) plus = 8 - (today.getDay() || 7);
  if (plus === null && (m = cut('(?:這|本)?(?:個)?(?:週|周|星期|禮拜)([一二三四五六日天末])', (x, a) => a !== '每'))) { plus = (wd(m[1]) - today.getDay() + 7) % 7; fix = true; }
  if (plus === null && ((m = cut(N + '月' + N + '[日號]?')) || (m = cut('(\\d{1,2})/(\\d{1,2})', (x, a, b) => !/[\d/]/.test(a) && !/[\d/]/.test(b))))) {
    const mo = num(m[1]), d = num(m[2]); let y = today.getFullYear(), q = new Date(y, mo - 1, d); if (q < day0(now)) q = new Date(++y, mo - 1, d);
    if (q.getMonth() === mo - 1 && q.getDate() === d) plus = gap(q, now); else return { t: text.trim(), at: 0 };
  }
  if (plus === null && (m = cut(N + '號', (x, a, b) => !/[路街巷弄段第]/.test(a) && !/[碼線樓房教出電桌球店公]/.test(b)))) { const d = num(m[1]); let q = new Date(today.getFullYear(), today.getMonth(), d); if (q < day0(now)) q = new Date(today.getFullYear(), today.getMonth() + 1, d); if (q.getDate() === d) plus = gap(q, now); }
  // 什麼時段、幾點
  if ((m = cut(Object.keys(PERIOD).join('|')))) per = PERIOD[m[0]];
  let h = null, mi = 0, exact = false;
  if ((m = cut('(\\d{1,2}):(\\d{2})', (x, a, b) => !/[\d:]/.test(a) && !/[\d:]/.test(b) && +x[1] < 24 && +x[2] < 60))) { h = +m[1]; mi = +m[2]; exact = /^0/.test(m[1]); }
  else if ((m = cut(N + '\\s*點(?:(半)|' + N + '分?|整|鐘)?', (x, a, b) => !/[心數滴子頭]/.test(b) && num(x[1]) < 25 && !(x[0] === '一點' && per === null && plus === null)))) { h = num(m[1]); mi = m[2] ? 30 : m[3] ? num(m[3]) : 0; if (mi > 59) mi = 0; if (h === 24) { h = 0; plus = (plus ?? 0) + 1; } }
  if (plus === null && per === null && h === null) return { t: text.trim(), at: 0 };
  const bare = plus === null; // 只說了幾點，沒說哪一天

  if (h === null) {
    const base = { dawn: 300, late: 1440, am: hm(set.am), noon: 720, pm: 900, eve: hm(set.eve), night: hm(set.pm) }[per];
    if (per) at = on(now, plus ?? 0, base);
    else if (plus === 0 && !fix) { const c = [hm(set.eve), hm(set.pm), 1290].map(q => on(now, 0, q)).find(q => q > now + 20 * MIN); at = c ?? Math.floor((now + 30 * MIN) / MIN) * MIN; }
    else at = on(now, plus, hm(set.am));
    if (at <= now && plus === null) at = on(now, 1, base); if (at <= now && fix) at = on(now, plus + 7, base ?? hm(set.am));
  } else {
    let more = 0;
    if (per === 'pm' || per === 'eve') { if (h < 12) h += 12; }
    else if (per === 'noon') { if (h < 4) h += 12; }
    else if (per === 'night') { if (h >= 5 && h < 12) h += 12; else if (h === 12) { h = 0; more = 1; } else if (h < 5) more = 1; }
    else if (per === 'late' || per === 'dawn') { if (h === 12) h = 0; if (per === 'late' && h >= 9 && h < 12) h += 12; else if (per === 'late' || plus === null) more = on(now, plus ?? 0, h * 60 + mi) <= now ? 1 : 0; }
    else if (per === null && !exact && h >= 1 && h <= 5) h += 12;
    at = on(now, (plus ?? 0) + more, h * 60 + mi);
    if (at <= now && per === null && !exact && h < 12) { const q = on(now, plus ?? 0, (h + 12) * 60 + mi); if (q > now) at = q; }
    if (at <= now && plus === null) at = on(now, 1, h * 60 + mi);
    if (at <= now && fix) at = on(now, plus + 7, h * 60 + mi);
  }
  return at <= now ? out(at, { past: true }) : bare ? out(at, { bare }) : out(at);
};


const T = '(?:\\d{1,2}:\\d{2}|(?:\\d{1,2}|[一二兩三四五六七八九十]{1,3})\\s*點(?:半|整|(?:\\d{1,2}|[一二三四五六七八九十]{1,3})分?)?)';
/** 找到時間才回傳 { t 標題, at 開始, end 結束或 0, bare 只說幾點沒說哪天, day 只說哪天沒說幾點 }。 */
const read = (text, now) => {
  const m = text.match(new RegExp('(' + T + ')\\s*(?:到|至|[-~－–～])\\s*((?:早上|上午|中午|下午|晚上)?\\s*' + T + ')')), cut = m ? text.replace(m[0], m[1]) : text;
  const r = parse(cut, now);
  if (!r.at || !r.t) return null;
  let end = 0;
  if (m) { const q = parse('今天' + m[2], +day0(now)); const a = new Date(q.at), b = new Date(r.at); if (q.at) { end = on(r.at, 0, a.getHours() * 60 + a.getMinutes()); while (end <= r.at) end += 12 * 60 * MIN; if (end - r.at > 12 * 60 * MIN) end -= 12 * 60 * MIN; if (gap(end, +b) > 1) end = 0; } }
  return { t: r.t, at: r.at, end, bare: !!r.bare, day: !new RegExp(T).test(text.replace(/[０-９：]/g, c => c === '：' ? ':' : String.fromCharCode(c.charCodeAt(0) - 65248))) && !/(早上|早晨|清晨|上午|中午|下午|傍晚|晚上|夜裡|今早|今晚|明早|明晚|分鐘|小時|鐘頭)/.test(text) };
};
root.When = { parse, read };
})(typeof module !== 'undefined' ? module.exports : self);
