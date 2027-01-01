// 示範用的假行程：以今天為準往前後排
const D = 864e5, d = n => new Date(Date.now() + 288e5 + n * D).toISOString().slice(0, 10), t = (n, h) => `${d(n)}T${h}:00`;
module.exports = g => {
  const wd = new Date(d(0) + 'T00:00Z').getUTCDay(), w = n => n - wd; // w(3)＝這週三
  g.cal('我的課表', '#33b679', 'owner'); g.cal('會議研習', '#4285f4'); g.cal('家庭日曆', '#d81b60'); g.cal('全校行事曆', '#f4511e'); g.cal('活動日曆', '#8e24aa', 'owner', { primary: true, defaultReminders: [{ method: 'popup', minutes: 1440 }] }); g.cal('台灣的節慶假日', '#d50000', 'reader'); g.cal('線上課程', '#616161', 'reader', { selected: false });
  const wk = (c, s, n, a, b, by, x) => g.add(c, s, t(w(n) - 14, a), t(w(n) - 14, b), { recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${by}`], ...x });
  wk('我的課表', '一班英語', 1, '08:25', '09:10', 'MO'); wk('我的課表', '二班英語', 1, '09:20', '10:05', 'MO'); wk('我的課表', '一班英語', 2, '10:15', '11:00', 'TU'); wk('我的課表', '課後總複習時間', 2, '16:00', '16:30', 'TU'); wk('我的課表', '二班英語', 3, '08:25', '09:10', 'WE'); wk('我的課表', '一班英語', 3, '09:20', '10:05', 'WE'); wk('我的課表', '二班英語', 4, '10:15', '11:00', 'TH');
  wk('會議研習', '教學研究會', 3, '10:15', '11:55', 'WE'); wk('會議研習', '備課研討會議', 4, '09:20', '11:00', 'TH'); wk('家庭日曆', '數學補習加強班', 1, '19:00', '21:00', 'MO,TH'); wk('家庭日曆', '英語補習加強班', 2, '17:00', '19:00', 'TU,FR'); wk('家庭日曆', '鋼琴課', 5, '20:00', '21:00', 'FR'); wk('活動日曆', '單字比賽練習', 5, '12:40', '13:05', 'FR'); wk('家庭日曆', '檢定補習加強班', 7, '09:00', '12:00', 'SU');
  g.add('會議研習', '數位學習公開課示範分享活動', t(w(3), '13:30'), t(w(3), '16:30'), { location: '示範國民小學', description: '請帶筆電<br>會議連結 <a href="https://meet.google.com/abc-defg-hij">https://meet.google.com/abc-<wbr>defg-hij</a><script>window.BAD=1</script>' });
  g.add('全校行事曆', '期末午餐會議', t(w(3), '14:00'), t(w(3), '15:30')); g.add('全校行事曆', '技藝專班第二次上課', t(w(2), '08:00'), t(w(2), '15:00')); g.add('全校行事曆', '課程教學領導專題講座與實務分享', t(w(1), '10:00'), t(w(1), '15:30')); g.add('全校行事曆', '第三次段考', d(w(16)), d(w(18)), { transparency: 'transparent' }); g.add('全校行事曆', '歌唱比賽暨結業式', d(w(17)), d(w(18))); g.add('全校行事曆', '田徑隊外縣市移地訓練營', d(w(11)), d(w(16)));
  g.add('家庭日曆', '紀念日', d(w(11)), d(w(12)), { recurrence: ['RRULE:FREQ=YEARLY'] }); g.add('台灣的節慶假日', '元旦', d(w(5)), d(w(6)));
  g.todo('School', '交課表調查', d(0)); g.todo('School', '印段考考卷', d(2), { notes: '雙面' }); g.todo('School', '回覆問卷', d(-3)); g.todo('Home', '整理照片'); g.todo('Home', '買木屑'); g.todo('Home', '指派的事', d(1), { assignmentInfo: {} });
  g.add('會議研習', '<img src=x onerror="window.BAD=1">測試', t(w(4), '13:00'), t(w(4), '13:30'), { attendees: [{ email: 'boss@x', displayName: '主辦人', organizer: true, responseStatus: 'accepted' }, { email: 'me@x', self: true, responseStatus: 'needsAction' }] });
};
