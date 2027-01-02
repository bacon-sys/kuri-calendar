"""用真的瀏覽器操作網頁，Google 那邊是 fake_calendar.js。python3 tests/web_e2e.py [截圖資料夾]"""
import functools, http.server, json, os, re, subprocess, sys, threading, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1] if len(sys.argv) > 1 else ''
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
web = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT + '/web')); threading.Thread(target=web.serve_forever, daemon=True).start()
PORT = 8791; fake = subprocess.Popen(['node', ROOT + '/tests/fake_calendar.js', str(PORT), ROOT + '/tests/seed.js'], env={**os.environ, 'TZ': 'Asia/Taipei'})
def raw(path, body=None): return urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{PORT}{path}', data=body)).read().decode()
def ctl(**k): return json.loads(raw('/ctl', json.dumps(k).encode()))
import atexit; atexit.register(fake.kill)
for _ in range(50):
    try: KEY = raw('/key'); break
    except Exception: time.sleep(.1)
URL = 'https://script.google.com/macros/s/AKfycbTESTtestTESTtestTEST/exec'; ok = bad = 0; down = [False]; errs = []
def t(name, v):
    global ok, bad
    if v: ok += 1
    else: bad += 1; print('✗', name)
def route(r):
    if down[0]: return r.abort()
    r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=raw('/', r.request.post_data.encode()))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None); x = b.new_context(viewport={'width': 1600, 'height': 900}, timezone_id='Asia/Taipei', locale='zh-TW', bypass_csp=True); x.route('https://script.google.com/**', route)
    g = x.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text)); g.set_default_timeout(6000)
    def shot(n, **k):
        if OUT: os.makedirs(OUT, exist_ok=True); g.wait_for_timeout(250); g.screenshot(path=f'{OUT}/{n}.png', **k)
    def idle(): g.wait_for_function('!kuriTest.db.box.length', timeout=9000); g.wait_for_timeout(120)
    def act(a, n=0): g.locator(f'[data-a={a}]').nth(n).click()
    def toast(): return g.inner_text('#toast')
    def day(n=0): return g.evaluate('n=>Core.plus(Core.ymd(Date.now()),n)', n)
    def fill(f, v): g.fill(f'[data-f={f}]', v); g.dispatch_event(f'[data-f={f}]', 'change')
    wd = g.evaluate('new Date().getDay()'); w = lambda n: n - wd
    g.goto(f'http://127.0.0.1:{web.server_port}/'); shot('01-hello')
    g.fill('#h-u', 'https://evil.example/exec'); g.fill('#h-k', KEY); g.click('.hello .btn'); t('擋下別的網址', 'script.google.com' in g.inner_text('#h-e'))
    g.fill('#h-u', URL); g.fill('#h-k', 'aaaa-bbbb-cccc-dddd'); g.click('.hello .btn'); g.wait_for_selector('.hello .err:not(:empty)'); t('密碼不對會說', '密碼不對' in g.inner_text('.hello'))
    g.fill('#h-k', KEY); g.click('.hello .btn'); g.wait_for_selector('.ev'); g.wait_for_timeout(900)
    t('預設是月，從星期日開始', g.locator('.dow span').first.inner_text() == '星期日' and g.locator('[data-v=month][aria-pressed=true]').count() == 1)
    t('日曆七本加待辦，Google 關掉的也關掉', g.locator('.cal').count() == 8 and g.locator('.cal [aria-checked=false]').count() == 1)
    t('內容不會被當成程式', g.evaluate('window.BAD') is None); shot('02-month')
    g.click('[data-v=weeks]'); g.wait_for_timeout(200); t('三週有三列', g.locator('.W').count() == 3)
    t('一個行程一行', g.evaluate("[...document.querySelectorAll('.ev')].every(e=>e.getBoundingClientRect().height<=26)")); t('格子沒有超出', g.evaluate("[...document.querySelectorAll('.C')].every(c=>c.scrollHeight<=c.clientHeight+1)")); shot('03-weeks')
    t('長條跨兩天', g.evaluate("(()=>{const b=[...document.querySelectorAll('.B')].find(e=>e.textContent.includes('段考')),c=document.querySelector('.C');return b.offsetWidth>c.offsetWidth*1.8})()"))
    g.click(f'.C[data-d="{day(w(3))}"] .n'); t('點一天，左頁換成那天', g.locator('.leaf h3').inner_text().startswith(str(int(day(w(3))[8:]))) and g.locator('.leaf .q').count() == 5); t('撞期會說', w(3) < 0 or '撞在一起' in g.inner_text('.say') or '分鐘' in g.inner_text('.say') or '下一件' in g.inner_text('.say')); shot('04-leaf')
    g.click('.leaf .q:has-text("公開課")'); t('小卡有地點、備註', '示範國民小學' in g.inner_text('#pop') and '請帶筆電' in g.inner_text('#pop') and g.locator('#pop a[href^="https://meet.google.com/abc-defg-hij"]').count() == 1); shot('05-pop'); g.keyboard.press('Escape'); t('Esc 關小卡', g.locator('#pop').is_hidden())
    # 新增
    g.keyboard.press('n'); g.fill('#f-t', '下週三10點到12點開會'); t('看得懂一句話', '10:00 – 12:00' in g.inner_text('#hint')); act('said'); t('照這樣填', g.input_value('#f-t') == '開會' and g.input_value('[data-f=st]') == '10:00' and g.input_value('[data-f=et]') == '12:00'); nxt = g.input_value('[data-f=s]')
    g.fill('#f-l', '圖書室'); g.click('[data-a=bell][data-m="10"]'); g.select_option('#f-c', label='會議研習'); g.click('[data-a=own][data-k="5"]'); shot('06-form'); act('save'); t('馬上看得到', g.locator('.ev:has-text("開會")').count() == 1); idle()
    e = ctl(event=['會議研習', '開會'])[0]; t('送到 Google', e['start']['dateTime'] == nxt + 'T10:00:00+08:00' and e['location'] == '圖書室' and e['reminders']['overrides'] == [{'method': 'popup', 'minutes': 10}] and e['colorId'] == '5')
    # 修改
    g.click('.ev:has-text("開會")'); act('edit'); g.fill('#f-t', '校務會議'); fill('st', '13:30'); t('結束跟著移', g.input_value('[data-f=et]') == '15:30'); act('save'); idle(); e = ctl(event=['會議研習', '校務會議'])[0]; t('修改送到 Google', e['start']['dateTime'][11:16] == '13:30' and e['location'] == '圖書室')
    g.click('.ev:has-text("校務會議")'); act('edit'); fill('et', '12:00'); act('save'); t('結束比開始早會擋', '結束要比開始晚' in g.inner_text('#f-err')); g.keyboard.press('Escape')
    g.click('.ev:has-text("校務會議")'); act('edit'); act('allday'); fill('e', g.evaluate('d=>Core.plus(d,1)', nxt)); act('save'); idle(); e = ctl(event=['會議研習', '校務會議'])[0]; t('改成整天兩天', e['start'] == {'date': nxt} and e['end']['date'] == g.evaluate('d=>Core.plus(d,2)', nxt) and g.locator('.B:has-text("校務會議")').count() == 1)
    # 拖曳
    def dragto(a, c): A = a.bounding_box(); B = c.bounding_box(); g.mouse.move(A['x'] + 30, A['y'] + 8); g.mouse.down(); g.mouse.move(A['x'] + 50, A['y'] + 20, steps=3); g.mouse.move(B['x'] + 40, B['y'] + B['height'] - 20, steps=5); 
    d1 = g.evaluate('d=>Core.plus(d,1)', nxt); dragto(g.locator('.B:has-text("校務會議")'), g.locator(f'.C[data-d="{d1}"]')); shot('07-drag'); g.mouse.up(); idle(); t('拖到隔天', ctl(event=['會議研習', '校務會議'])[0]['start']['date'] == d1); g.click('#toast button'); idle(); t('拖曳可以復原', ctl(event=['會議研習', '校務會議'])[0]['start']['date'] == nxt)
    # 刪除與復原
    g.click('.B:has-text("校務會議")'); act('del'); g.wait_for_timeout(100); idle(); t('刪除', ctl(event=['會議研習', '校務會議']) == [] and g.locator('.B:has-text("校務會議")').count() == 0); g.click('#toast button'); idle(); g.wait_for_selector('.B:has-text("校務會議")'); t('刪除可以復原', len(ctl(event=['會議研習', '校務會議'])) == 1)
    # 共用日曆先問
    act('today'); g.locator('.ev:has-text("技藝專班")').first.click(); act('edit'); g.fill('#f-t', '技藝專班'); act('save'); t('共用日曆先問', '大家一起用' in g.inner_text('#shade')); shot('08-ask'); g.click('[data-a=answer][data-v=""]'); t('取消會回到表單，不會不見', g.input_value('#f-t') == '技藝專班'); act('save'); g.click('[data-a=answer][data-v="1"]'); idle(); t('確定後才改', len(ctl(event=['全校行事曆', '技藝專班'])) == 1)
    # 重複
    wk = lambda n: [s for s in ctl(show='我的課表') if s.startswith(day(w(n)))]
    g.locator(f'.C[data-d="{day(w(8))}"] .ev:has-text("二班英語")').click(); g.wait_for_function("document.querySelector('#rule').textContent.includes('每週一')"); t('說得出重複方式', True); act('edit'); g.fill('#f-t', '二班複習'); act('save'); t('問要改哪些', g.locator('[data-a=answer]').count() == 4); g.click('[data-v=one]'); idle(); t('只改這次', any('二班複習' in s for s in wk(8)) and not any('二班複習' in s for s in wk(15)))
    g.locator(f'.C[data-d="{day(w(8))}"] .ev:has-text("一班英語")').click(); act('del'); g.click('[data-v=next]'); idle(); g.wait_for_timeout(300); t('刪這次和以後', not any('一班' in s for s in wk(8)) and not any('一班' in s for s in wk(15)) and any('一班' in s for s in wk(1))); t('畫面也跟著少', g.locator(f'.C[data-d="{day(w(15))}"] .ev:has-text("一班英語")').count() == 0); g.click('#toast button'); idle(); g.wait_for_timeout(300); t('系列可以復原', any('一班' in s for s in wk(15)))
    g.keyboard.press('n'); g.fill('#f-t', '晨跑'); t('預設放主要日曆', g.evaluate("()=>{const s=document.querySelector('#f-c');return kuriTest.db.cals.find(c=>c.id===s.value).p===1}")); g.select_option('#f-c', label='會議研習'); fill('s', day(w(1))); g.select_option('#f-rr', 'X'); g.click('[data-a=rday][data-c=WE]'); g.select_option('[data-f=ru]', 'n'); fill('rn', '4'); shot('09-repeat'); act('save'); idle(); g.wait_for_timeout(300); l = [s for s in ctl(show='會議研習') if '晨跑' in s]; t('自訂重複：一、三共四次', [s[:10] for s in l] == [day(w(1)), day(w(3)), day(w(8)), day(w(10))]); t('四次都畫出來', g.locator('.ev:has-text("晨跑")').count() == 4)
    # 週、日
    g.keyboard.press('w'); g.wait_for_selector('.blk'); g.wait_for_timeout(300); shot('10-week'); t('週有七欄', g.locator('.col').count() == 7); B = g.locator('.blk:has-text("午餐會議")').bounding_box(); A = g.locator('.blk:has-text("公開課")').bounding_box(); t('撞期並排', A['x'] + A['width'] <= B['x'] + 2)
    blk = g.locator('.blk:has-text("單字比賽")'); blk.scroll_into_view_if_needed(); A = blk.bounding_box(); g.mouse.move(A['x'] + 30, A['y'] + 6); g.mouse.down(); g.mouse.move(A['x'] + 30, A['y'] + 30, steps=3); g.mouse.move(A['x'] + 30, A['y'] + 6 + g.evaluate("parseFloat(getComputedStyle(document.querySelector('.TG')).getPropertyValue('--hh'))"), steps=3); g.mouse.up(); g.click('[data-v=one]'); idle(); s = [q for q in ctl(show='活動日曆') if q.startswith(day(w(5)))]; t('拖著換時間', len(s) == 1 and 'T13:4' in s[0])
    c = g.locator(f'.col[data-d="{day(w(6))}"]').bounding_box(); top = g.locator('.Ts').bounding_box()['y'] + 60; g.mouse.move(c['x'] + 50, top); g.mouse.down(); g.mouse.move(c['x'] + 50, top + 50, steps=4); g.mouse.move(c['x'] + 50, top + 108, steps=4); g.mouse.up(); g.wait_for_selector('#f-t'); t('拉出一段新行程', g.input_value('[data-f=s]') == day(w(6)) and g.inner_text('#f-len').startswith('2')); g.keyboard.press('Escape'); g.keyboard.press('d'); g.wait_for_selector('.TG'); g.wait_for_timeout(200); shot('11-day'); t('日只有一欄', g.locator('.col').count() == 1)
    # Google 那邊改
    g.keyboard.press('x'); ctl(add=['家庭日曆', '爺爺生日', day(w(2)), day(w(3))]); act('again'); g.wait_for_selector('.B:has-text("爺爺生日")'); t('Google 新增的會出現', True); ctl(drop='爺爺生日'); act('again'); g.wait_for_selector('.B:has-text("爺爺生日")', state='detached'); t('Google 刪掉的會消失', True)
    # 待辦整條紅
    act('today'); g.click('.bar [data-v=month]'); g.wait_for_timeout(250); bg = lambda q: g.evaluate("q=>{const e=document.querySelector(q);return e&&getComputedStyle(e).backgroundColor}", q)
    t('還沒做的整條紅', bg('.G .ev.T.due') == 'rgb(198, 92, 76)'); t('過期的有驚嘆號', g.locator('.G .ev.T.due .tick i:text-is("!")').count() >= 1); t('待辦在行程上面', g.evaluate("()=>[...document.querySelectorAll('.G .C')].every(c=>{const l=[...c.querySelectorAll('.ev')],i=l.findLastIndex(e=>e.matches('.due')),j=l.findIndex(e=>!e.matches('.T'));return i<0||j<0||i<j})")); t('做完的不上色', g.locator('.G .ev.T.done').count() == 0 or bg('.G .ev.T.done') == 'rgba(0, 0, 0, 0)')
    g.click('.bar [data-v=week]'); g.wait_for_timeout(250); t('週的待辦也是紅的', bg('.Ta .B.T.due') == 'rgb(198, 92, 76)'); shot('33-todo-week')
    # 圖示
    act('tab', 0); t('日曆清單每本都有圖示', g.locator('.cal[style] .im').count() >= 6);
    g.locator('.cal:has-text("會議研習")').hover(); g.locator('.cal:has-text("會議研習") .round').click(); t('猜的圖示先選好', g.get_attribute('.marks [aria-pressed=true]', 'data-k') == 'talk'); shot('32-mark'); g.click('[data-a=mark][data-k=star]'); g.wait_for_timeout(300); t('換圖示', g.get_attribute('.marks [aria-pressed=true]', 'data-k') == 'star' and 'star' in g.evaluate("Object.values(kuriTest.db.prefs.mark)")); g.click('[data-a=mark][data-k=talk]'); g.wait_for_timeout(300); g.keyboard.press('Escape')
    for v, want in (('week', True), ('weeks', False), ('month', False)): g.click(f'.bar [data-v={v}]'); g.wait_for_timeout(250); t(f'{v} 放不放圖示', (g.locator('.R .im').count() > 0) == want)
    # 撕日曆
    act('tab', 1); n0 = g.inner_text('.leaf h3 b'); fly = lambda: g.locator('.flying').count()
    g.click('[data-a=leaf] >> nth=1'); t('往後會撕下一張', fly() == 1 and g.inner_text('.leaf h3 b') != n0); g.wait_for_timeout(800); t('撕完不留下來', fly() == 0); g.click('[data-a=leaf] >> nth=0'); t('往前會貼回去', fly() == 2 and g.inner_text('.leaf h3 b') == n0); g.wait_for_timeout(700)
    for _ in range(5): g.click('[data-a=leaf] >> nth=1')
    t('連按只留一張在飛', fly() <= 1); g.wait_for_timeout(800); t('連按後日期正確', fly() == 0 and g.inner_text('.leaf h3 b') == str(int(g.evaluate("()=>Core.plus(Core.ymd(Date.now()),5)")[8:])) if n0 == str(int(day()[8:])) else True)
    g.emulate_media(reduced_motion='reduce'); g.click('[data-a=leaf] >> nth=1'); t('電腦設定少動畫就不撕', fly() == 0); g.emulate_media(reduced_motion='no-preference'); act('today')
    # 待辦
    todo = lambda: {q['title']: q for q in ctl(todos=1)}
    act('today'); g.wait_for_selector('.ev.T:has-text("交課表調查")'); t('待辦在今天，過期的也跟著', g.locator(f'.C[data-d="{day()}"] .T').count() == 2); act('tab', 1); t('日曆紙只列行程，不列待辦', g.locator('.leaf').count() == 1 and g.locator('.leaf .T, .leaf [data-a=free]').count() == 0); shot('17-todo-leaf'); act('tab', 0); act('free'); t('沒日期的在日曆那頁的有空再做', g.locator('.low .T:has-text("買木屑")').count() == 1); shot('17-todo')
    g.click('.R .ev.T:has-text("交課表調查") .tick'); idle(); t('打勾存進 Google Tasks', todo()['交課表調查']['status'] == 'completed' and g.locator('.R .ev.T.done:has-text("交課表調查") svg').count() == 1); g.click('.R .ev.T:has-text("交課表調查") .tick'); idle(); t('可以取消打勾', todo()['交課表調查']['status'] == 'needsAction')
    g.keyboard.press('n'); act('kind', 1); g.fill('#f-t', '明天要帶雨傘'); act('said'); shot('18-todo-form'); t('待辦也看得懂日期', g.input_value('[data-f=due]') == day(1)); act('save'); idle(); q = todo(); k = [x for x in q if '雨傘' in x]; t('新增待辦', len(k) == 1 and q[k[0]]['due'][:10] == day(1))
    g.locator('.low .T:has-text("買木屑") [data-a=open]').click(); act('edit'); g.click('[data-a=due] >> nth=1'); act('save'); idle(); t('改日期', todo()['買木屑']['due'][:10] == day())
    d2 = day(2) if wd < 5 else day(-2); A = g.locator('.R .ev.T:has-text("買木屑") span').bounding_box(); B = g.locator(f'.C[data-d="{d2}"]').bounding_box(); g.mouse.move(A['x'] + 20, A['y'] + 8); g.mouse.down(); g.mouse.move(A['x'] + 40, A['y'] + 20, steps=3); g.mouse.move(B['x'] + 40, B['y'] + B['height'] - 20, steps=5); g.mouse.up(); idle(); t('拖待辦換日期', todo()['買木屑']['due'][:10] == d2); g.click('#toast button'); idle()
    g.locator('.R .ev.T:has-text("買木屑")').click(); act('del'); idle(); t('刪待辦', '買木屑' not in todo()); g.locator('.R .ev.T:has-text("指派的事")').click(); t('指派的不能改', g.locator('#pop [data-a=edit]').count() == 0); g.keyboard.press('Escape'); g.keyboard.press('w'); g.wait_for_selector('.Ta .B.T'); shot('19-todo-week'); t('週檢視的待辦在整天那排', True); g.keyboard.press('x')
    # 電腦提醒
    g.evaluate("()=>{window.BELL=[];window.Notification=class{constructor(t,o){BELL.push([t,o.body])}static permission='default';static async requestPermission(){return Notification.permission='granted'}}}"); ctl(add=['家庭日曆', '接孩子', g.evaluate("()=>{const d=new Date(Date.now()+6e5);return Core.ymd(d)+'T'+Core.hm0(d)+':00'}"), g.evaluate("()=>{const d=new Date(Date.now()+6e5+36e5);return Core.ymd(d)+'T'+Core.hm0(d)+':00'}"), {'reminders': {'useDefault': False, 'overrides': [{'method': 'popup', 'minutes': 10}]}}])
    act('set'); act('bellset'); g.wait_for_selector('[data-a=belltry]'); shot('20-bell'); g.keyboard.press('Escape'); t('打開時不會一次跳一堆舊的', g.evaluate('()=>BELL.length') == 0); act('again'); g.wait_for_timeout(700); n = g.evaluate('()=>BELL'); t('時間到會跳', len(n) == 1 and n[0][0] == '接孩子' and '分鐘後' in n[0][1]); g.evaluate('()=>kuriTest.ringing()'); t('不會重複跳', g.evaluate('()=>BELL.length') == 1)
    # 沒網路
    down[0] = True; g.keyboard.press('n'); g.fill('#f-t', '沒網路記的'); g.keyboard.press('Enter'); g.wait_for_selector('.note'); t('沒網路也記得住', g.locator('.wait:has-text("沒網路記的")').count() >= 1 and '1 個改動' in g.inner_text('.note')); shot('12-offline'); g.reload(); g.wait_for_selector('.wait:has-text("沒網路記的")'); t('重開還在', True); down[0] = False; act('again'); idle(); t('有網路就補送，而且只有一件', sum('沒網路記的' in s for c in ['會議研習', '活動日曆', '全校行事曆'] for s in ctl(show=c)) == 1)
    # 失敗
    g.evaluate("kuriTest.db.cals.find(c=>c.n.includes('節慶')).w=1"); g.keyboard.press('n'); g.fill('#f-t', '不能記'); g.select_option('#f-c', label='台灣的節慶假日'); act('save'); g.wait_for_function("document.querySelector('#toast').textContent.includes('沒有存進去')"); t('被拒絕會說原因，也能重新打開', '只能看' in toast()); g.click('#toast button'); t('內容還在', g.input_value('#f-t') == '不能記'); g.keyboard.press('Escape')
    # 搜尋、設定
    g.keyboard.press('/'); g.fill('#q', '鋼琴'); g.wait_for_selector('.res'); g.wait_for_timeout(900); t('搜尋', g.locator('.res').count() > 20); shot('13-find'); g.locator('.res').nth(2).click(); g.wait_for_selector('#pop:not([hidden])'); t('點結果會打開', '鋼琴課' in g.inner_text('#pop')); g.keyboard.press('Escape')
    act('tab', 0); g.locator('.cal:has-text("會議研習")').hover(); g.locator('.cal:has-text("會議研習") .round').click(); g.click('[data-a=ink][data-k=teal]'); g.wait_for_timeout(300); g.keyboard.press('Escape'); t('換顏色存在 Google', any(v == 'teal' for v in g.evaluate("kuriTest.db.prefs.ink && Object.values(kuriTest.db.prefs.ink)")))
    n = g.locator('.ev').count(); g.click('.cal:has-text("家庭日曆") [role=checkbox]'); t('關掉一本', g.locator('.ev').count() < n and g.locator('.ev:has-text("補習")').count() == 0); g.click('.cal:has-text("家庭日曆") [role=checkbox]'); g.wait_for_selector('.ev:has-text("補習")')
    act('set'); g.wait_for_selector('[data-a=newkey]'); act('newkey'); g.wait_for_selector('.code'); t('可以複製給手機', g.locator('[data-a=copykey]').count() == 1); k2 = g.inner_text('.code'); t('產生另一組密碼', bool(re.match(r'^([0-9a-f]{4}-){3}[0-9a-f]{4}$', k2))); act('check'); g.wait_for_function("document.querySelector('.sheet').textContent.includes('✓ 全部刪除')"); t('檢查連線', '✗' not in g.inner_text('.sheet')); shot('14-set'); act('offkey'); g.wait_for_timeout(300); t('停用那一組', json.loads(raw('/', json.dumps({'k': k2, 'a': 'hi'}).encode()))['ok'] is False)
    g.click('[data-a=theme][data-v=night]'); g.click('[data-a=weeks][data-v="4"]'); g.keyboard.press('Escape'); t('改成四週', g.locator('.W').count() == 4); act('tab', 1); shot('15-night'); g.evaluate("localStorage.setItem('kuri-cal',JSON.stringify({...JSON.parse(localStorage.getItem('kuri-cal')),theme:'day',weeks:3}))")
    act('today'); g.evaluate("()=>{kuriTest.cfg.side=true;kuriTest.cfg.tab='cal'}"); g.click('.bar [data-v=month]'); g.wait_for_timeout(200); n0 = g.locator('.cal').count(); g.locator('.cal:has-text("家庭日曆")').hover(); g.locator('.cal:has-text("家庭日曆") [data-a=calset]').click(); shot('22-calset'); act('gone'); g.wait_for_timeout(400)
    t('從清單移除，行程也不見', g.locator('.cal').count() == n0 - 1 and g.locator('.ev:has-text("補習")').count() == 0); t('Google 那邊沒有動', len(ctl(show='家庭日曆')) > 0); act('find'); g.fill('#q', '鋼琴'); g.wait_for_timeout(900); t('搜尋也不出現', g.locator('.res').count() == 0); act('close'); g.keyboard.press('n'); t('新增時也不列', '家庭日曆' not in g.inner_text('#f-c')); act('close')
    g.reload(); g.wait_for_selector('.ev'); g.wait_for_timeout(600); t('重開還是移除的', g.locator('.cal').count() == n0 - 1); act('set'); g.wait_for_selector('[data-a=newkey]'); g.wait_for_timeout(700); g.locator('[data-a=regain]').scroll_into_view_if_needed(); shot('22-regain'); act('regain'); g.wait_for_timeout(900); act('close'); t('加回來，行程也回來', g.locator('.cal').count() == n0 and g.locator('.ev:has-text("補習")').count() > 0)
    see = "()=>{const q=document.querySelector('.Ts').getBoundingClientRect(),l=document.querySelector('.nowline').getBoundingClientRect();return l.top>q.top&&l.top<q.bottom}"
    act('today'); g.click('.bar [data-v=weeks]'); g.wait_for_timeout(200)
    t('過去的變淡，還沒到的不變', g.evaluate("()=>{const T=Date.now(),l=[...document.querySelectorAll('.ev:not(.T)')].map(e=>{const k=e.dataset.k,v=kuriTest.db.ev.find(x=>x.key===k);return v&&[v.E<=T,e.classList.contains('past')]}).filter(Boolean);return l.some(x=>x[0])&&l.some(x=>!x[0])&&l.every(x=>x[0]===x[1])}"))
    for v in ('week', 'day'): g.click('.bar [data-v=month]'); g.click(f'.bar [data-v={v}]'); g.wait_for_timeout(200); t(f'切到 {v} 直接看到現在', g.evaluate(see)); g.evaluate("()=>{document.querySelector('.Ts').scrollTop=0}"); g.evaluate("()=>kuriTest.paint?.()"); act('today'); g.wait_for_timeout(200); t(f'{v} 按今天回到現在', g.evaluate(see)); shot('23-now-' + v)
    g.set_viewport_size({'width': 1241, 'height': 537}); g.evaluate("()=>{kuriTest.cfg.theme='day';kuriTest.cfg.side=true;kuriTest.cfg.tab='cal';kuriTest.cfg.view='weeks';kuriTest.cfg.weeks=3}"); N_ = w(10)
    for ti, h1, h2 in [('晨間導護輪值', '07:30', '08:10'), ('校長課程教學領導講座', '09:00', '11:30'), ('九年級第八節總複習', '16:00', '16:45')]: ctl(add=['全校行事曆', ti, f'{day(N_)}T{h1}:00', f'{day(N_)}T{h2}:00', {}])
    act('again'); g.wait_for_timeout(1500); act('today'); g.wait_for_timeout(500); shot('20-laptop'); over = g.evaluate("()=>{const r=[...document.querySelectorAll('.bar>*')].filter(e=>e.offsetWidth&&!e.classList.contains('grow')).map(e=>e.getBoundingClientRect());return r.every((a,i)=>!i||r[i-1].right<=a.left+1)&&r.at(-1).right<=innerWidth}"); t('小螢幕標題不會和按鈕疊在一起', over and g.evaluate("()=>{const h=document.querySelector('.bar h1');return h.scrollWidth<=h.clientWidth+1}"))
    m = g.evaluate("()=>Math.max(...[...document.querySelectorAll('.C')].map(c=>c.querySelectorAll('.ev').length))"); t(f'小螢幕三週一格放得下六件（{m}）', m >= 6); t('小螢幕格子沒有超出', g.evaluate("[...document.querySelectorAll('.C')].every(c=>c.scrollHeight<=c.clientHeight+1)"))
    g.click(f'.C[data-d="{day(w(3))}"] .n'); g.wait_for_timeout(250); shot('24-leaf'); q = g.evaluate("()=>{const l=document.querySelector('.low').getBoundingClientRect();return {n:document.querySelectorAll('.leaf .q').length,see:[...document.querySelectorAll('.leaf .q')].filter(e=>e.getBoundingClientRect().bottom<=l.bottom+1).length,cut:[...document.querySelectorAll('.leaf .q s')].filter(e=>e.scrollWidth>e.clientWidth+1).length}}"); t(f'日曆紙在小螢幕看得到五件以上（{q}）', q['see'] >= min(q['n'], 5) and q['cut'] == 0); t('日曆紙標題都只有一行，移上去看得到全名', g.evaluate("()=>[...document.querySelectorAll('.leaf .q:not(.T)')].every(q=>{const b=q.querySelector('b');return b.getBoundingClientRect().height<=22&&q.querySelector('span').title.startsWith(b.textContent)})")); g.click('[data-a=tab][data-t=cal]')
    for v in ('month', 'week', 'day'): g.click(f'.bar [data-v={v}]'); g.wait_for_timeout(500); shot('20-laptop-' + v)
    g.click('.bar [data-v=weeks]'); act('set')
    for k in (1, 2, 0): g.click(f'[data-a=txt][data-v="{k}"]'); g.wait_for_timeout(150); t(f'電腦字級 {k} 沒有超出', g.evaluate("[...document.querySelectorAll('.C')].every(c=>c.scrollHeight<=c.clientHeight+1)")); (act('close'), shot(f'21-size{k}'), act('set'))
    act('close')
    for W, HH in [(1366, 650), (1536, 740), (1920, 970), (1180, 700), (390, 800)]:
        g.set_viewport_size({'width': W, 'height': HH}); g.reload(); g.wait_for_selector('.G,.cells'); g.wait_for_timeout(700); t(f'{W} 寬沒有橫向捲動 ' + str(g.evaluate("[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,3).map(e=>e.className+e.tagName)")), g.evaluate('document.documentElement.scrollWidth<=innerWidth')); t(f'{W} 格子沒有超出', g.evaluate("[...document.querySelectorAll('.C')].every(c=>c.scrollHeight<=c.clientHeight+1)")); t(f'{W} 上排沒有擠出去', g.evaluate("(()=>{const r=document.querySelector('.R,.P').getBoundingClientRect();return [...document.querySelectorAll('.bar>*,.Ph>*')].every(e=>{const q=e.getBoundingClientRect();return q.right<=r.right+1&&q.left>=r.left-1})})()")); shot(f'16-{W}')
    g.set_viewport_size({'width': 1600, 'height': 900}); raw('/', json.dumps({'k': KEY, 'a': 'offkey', 'id': json.loads(raw('/', json.dumps({'k': KEY, 'a': 'keys'}).encode()))['dev']}).encode()); g.reload(); g.wait_for_selector('.hello'); t('密碼被停用會請你重新連線', '停用' in g.inner_text('.hello'))
    y = b.new_context(timezone_id='Asia/Taipei'); y.route('https://script.google.com/**', route); h = y.new_page(); h.on('console', lambda m: m.type == 'error' and errs.append(m.text)); h.on('pageerror', lambda e: errs.append(str(e))); h.goto(f'http://127.0.0.1:{web.server_port}/'); h.fill('#h-u', URL); h.fill('#h-k', raw('/newkey')); h.click('.hello .btn'); h.wait_for_selector('.ev'); t('開著內容安全規則也能用', True)
    e = [q for q in errs if 'ERR_FAILED' not in q and 'net::' not in q]; t('沒有程式錯誤：' + '；'.join(e[:3]), not e); b.close()
fake.kill(); print(f'{ok}/{ok + bad} 通過'); sys.exit(1 if bad else 0)
