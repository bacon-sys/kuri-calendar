"""手機版的畫面和操作，手機日曆是 fake_provider.js。python3 tests/phone_e2e.py [截圖資料夾]"""
import functools, http.server, json, os, subprocess, sys, threading, time, urllib.request, atexit
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = sys.argv[1] if len(sys.argv) > 1 else ''
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
web = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT + '/web')); threading.Thread(target=web.serve_forever, daemon=True).start()
fake = subprocess.Popen(['node', ROOT + '/tests/fake_calendar.js', '8792', ROOT + '/tests/seed.js'], env={**os.environ, 'TZ': 'Asia/Taipei'}); atexit.register(fake.kill)
def raw(path, body=None): return urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:8792{path}', data=body)).read().decode()
for _ in range(50):
    try: KEY = raw('/key'); break
    except Exception: time.sleep(.1)
SEED = open(ROOT + '/tests/fake_provider.js', encoding='utf8').read() + """
;(()=>{const f=window.F=FakeProvider();window.KuriCal=f.N;const D=864e5,d=n=>new Date(Date.now()+288e5+n*D).toISOString().slice(0,10),wd=new Date(d(0)+'T00:00Z').getUTCDay(),w=n=>d(n-wd),T=(n,h)=>w(n)+'T'+h;
f.cal('我的課表','#33b679');f.cal('會議研習','#4285f4');f.cal('家庭日曆','#d81b60');f.cal('全校行事曆','#f4511e');f.cal('活動日曆','#8e24aa',700,{prim:1});f.cal('台灣的節慶假日','#d50000',200);
const k=(c,t,n,a,b,by)=>f.add(c,t,T(n-14,a),T(n-14,b),'FREQ=WEEKLY;BYDAY='+by);k('我的課表','一班英語',1,'08:25','09:10','MO');k('我的課表','二班英語',1,'09:20','10:05','MO');k('我的課表','一班英語',2,'10:15','11:00','TU');k('我的課表','課後總複習時間',2,'16:00','16:30','TU');k('我的課表','二班英語',3,'08:25','09:10','WE');k('我的課表','一班英語',3,'09:20','10:05','WE');k('我的課表','二班英語',4,'10:15','11:00','TH');k('會議研習','教學研究會',3,'10:15','11:55','WE');k('會議研習','備課研討會議',4,'09:20','11:00','TH');k('家庭日曆','數學補習加強班',1,'19:00','21:00','MO,TH');k('家庭日曆','英語補習加強班',2,'17:00','19:00','TU,FR');k('家庭日曆','鋼琴課',5,'20:00','21:00','FR');k('活動日曆','單字比賽練習',5,'12:40','13:05','FR');k('家庭日曆','檢定補習加強班',7,'09:00','12:00','SU');
f.add('會議研習','數位學習公開課示範分享活動',T(3,'13:30'),T(3,'16:30'),'',{eventLocation:'示範國民小學'});f.add('全校行事曆','期末午餐會議',T(3,'14:00'),T(3,'15:30'));f.add('全校行事曆','技藝專班第二次上課',T(2,'08:00'),T(2,'15:00'));f.add('全校行事曆','第三次段考',w(4),w(6));f.add('台灣的節慶假日','元旦',w(5),w(6));if(window.DENY)f.deny();})();"""
URL = 'https://script.google.com/macros/s/AKfycbTESTtestTESTtestTEST/exec'; ok = bad = 0; errs = []
def t(name, v):
    global ok, bad
    if v: ok += 1
    else: bad += 1; print('✗', name)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None); x = b.new_context(viewport={'width': 384, 'height': 790}, device_scale_factor=2, has_touch=True, is_mobile=True, timezone_id='Asia/Taipei', locale='zh-TW', bypass_csp=True)
    x.route('https://script.google.com/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=raw('/', r.request.post_data.encode())))
    g = x.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: m.type == 'error' and errs.append(m.text)); g.set_default_timeout(6000); g.add_init_script('window.DENY=!localStorage.getItem("kuri-cal");' + SEED)
    def shot(n):
        if OUT: os.makedirs(OUT, exist_ok=True); g.wait_for_timeout(320); g.screenshot(path=f'{OUT}/p{n}.png')
    def act(a, n=0): g.locator(f'[data-a={a}]').nth(n).tap()
    def idle(): g.wait_for_function('!kuriTest.db.box.length'); g.wait_for_timeout(150)
    rows = lambda q: g.evaluate("q=>F.rows.filter(r=>!r.deleted&&r.title===q)", q); day = lambda n=0: g.evaluate('n=>Core.plus(Core.ymd(Date.now()),n)', n)
    g.goto(f'http://127.0.0.1:{web.server_port}/'); wd = g.evaluate('new Date().getDay()'); w = lambda n: day(n - wd); shot('01-hello'); act('allow'); g.wait_for_selector('.cell .ev'); g.evaluate("()=>{kuriTest.cfg.theme='day'}"); act('today'); g.wait_for_timeout(300); shot('02-week')
    t('打開是一週八格，從星期日開始', g.locator('.cell').count() == 8 and g.locator('.cell h3').first.inner_text().endswith('日')); t('栗子在第八格', g.locator('.cell').nth(7).locator('canvas').count() == 1)
    fits = "()=>[...document.querySelectorAll('.cell,.C')].every(c=>c.scrollHeight<=c.clientHeight+1)&&document.documentElement.scrollWidth<=innerWidth"; t('格子沒有超出', g.evaluate(fits))
    t('字都看得清楚，一件一行', g.evaluate("()=>[...document.querySelectorAll('.cell .ev')].every(e=>e.getBoundingClientRect().height<=22)"))
    g.locator(f'.cell[data-d="{w(3)}"] h3').tap(); g.wait_for_selector('.sheet .leaf'); shot('03-leaf'); t('點一天看整天', g.locator('.sheet .q').count() == 5); g.locator('.sheet .q:has-text("公開課")').tap(); g.wait_for_selector('#pop:not([hidden])'); shot('04-pop'); t('小卡有地點', '示範國民小學' in g.inner_text('#pop')); act('edit'); shot('05-edit'); g.fill('#f-t', '公開課改名'); act('save'); idle(); t('改名存進手機日曆', len(rows('公開課改名')) == 1)
    act('new'); g.fill('#f-t', '下週三10點到12點開會'); act('said'); shot('06-new'); act('save'); idle(); r = rows('開會'); t('新增，預設提醒 1 天前', len(r) == 1 and r[0]['m'] == [1440] and r[0]['dtend'] - r[0]['dtstart'] == 72e5)
    act('today'); g.locator('.ev:has-text("鋼琴課")').tap(); act('edit'); g.wait_for_function("()=>document.querySelector('#f-rr')"); g.fill('#f-t', '鋼琴成果發表'); act('save'); g.locator('[data-v=one]').tap(); idle(); t('重複只改一次', len(rows('鋼琴成果發表')) == 1 and len(rows('鋼琴課')) == 1); shot('07-after')
    act('step', 1); g.wait_for_timeout(250); t('翻到下週', g.locator('.cell h3').first.inner_text().startswith(str(int(w(7)[8:])))); t('返回鍵先回這週', g.evaluate('()=>kuriBack()') is True and g.evaluate('()=>kuriBack()') is False)
    g.evaluate("""()=>{const e=document.querySelector('.Pb'),T=(x)=>new Touch({identifier:1,target:e,clientX:x,clientY:300});e.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[T(300)],changedTouches:[T(300)]}));e.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[T(120)]}))}"""); g.wait_for_timeout(500); t('左滑到下週', g.locator('.cell h3').first.inner_text().startswith(str(int(w(7)[8:])))); act('today')
    for v, n in [('day', '08-day'), ('weeks', '09-weeks'), ('month', '10-month')]: g.locator(f'.Pf [data-v={v}]').tap(); g.wait_for_timeout(300); shot(n); t(v + ' 沒有超出', g.evaluate(fits))
    g.locator(f'.C[data-d="{w(4)}"] .ev').first.tap(); g.wait_for_selector('.sheet .leaf'); t('月檢視點小字也是看那一天', g.locator('.sheet .q').count() >= 3); act('close'); g.locator('.Pf [data-v=week]').tap()
    act('menu'); shot('11-menu'); g.locator('.cal:has-text("家庭日曆") [role=checkbox]').tap(); t('關掉一本', g.locator('.cell .ev:has-text("補習")').count() == 0 and '3' in g.evaluate('()=>F.N.sent.off')); g.locator('.cal:has-text("家庭日曆") [role=checkbox]').tap(); act('set'); g.wait_for_timeout(200); shot('12-set'); act('bellset'); g.wait_for_selector('[data-a=belltry]'); t('打開提醒', g.evaluate('()=>F.N.sent.bell')); g.locator('[data-a=pin]').first.tap(); t('放小工具', g.evaluate('()=>F.N.pinned') == 'book'); t('沒有電腦版的裝置密碼', g.locator('[data-a=newkey]').count() == 0)
    act('close'); act('new'); t('預設放活動日曆', g.evaluate("()=>document.querySelector('#f-c').selectedOptions[0].textContent") == '活動日曆'); act('kind', 1); shot('22-task-off'); t('還沒接上也看得到待辦分頁', g.locator('#h-u').count() == 1)
    g.fill('#h-u', f'網址 {URL} 密碼 {KEY}'); t('整段貼上會自己分開', g.input_value('#h-u') == URL and g.input_value('#h-k') == KEY); act('link'); g.wait_for_selector('#f-t'); t('接上就能直接寫待辦', g.locator('#f-c option').count() > 0); shot('23-task-on'); act('close'); act('menu'); act('set'); g.wait_for_selector('[data-a=unlink]'); shot('13-linked'); act('close'); shot('14-todo'); g.locator(f'.cell[data-d="{day()}"] h3').tap(); t('待辦接上', g.locator('.sheet .T').count() == 2); g.locator('.sheet .T .tick').first.tap(); idle(); t('打勾', g.locator('.sheet .T.done').count() == 1); shot('14-tick'); act('close')
    act('new'); act('kind', 1); g.fill('#f-t', '買麵包'); shot('15-todo-form'); act('save'); idle(); t('新增待辦到 Google Tasks', '買麵包' in raw('/ctl', json.dumps({'todos': 1}).encode()))
    g.evaluate("()=>{F.add('家庭日曆','爺爺生日',Core.ymd(Date.now()),Core.plus(Core.ymd(Date.now()),1));kuriChanged()}"); g.wait_for_selector('.Bq:has-text("爺爺生日")'); t('手機同步進來的會自己出現', True)
    g.evaluate("()=>{const d=Core.ymd(Date.now());F.add('活動日曆','親師座談',d,Core.plus(d,1),'',{eventLocation:'圖書室'});kuriChanged()}"); g.wait_for_timeout(300); g.evaluate("()=>kuriGo({d:Core.ymd(Date.now())})"); g.locator('.sheet .q:has-text("親師座談")').tap(); g.wait_for_selector('#pop:not([hidden])'); g.evaluate("()=>{F.rows.find(r=>r.title==='親師座談').description='<b>帶名單</b><br>提早十分鐘';kuriChanged()}"); g.wait_for_function("()=>document.querySelector('#pop').innerText.includes('提早十分鐘')"); t('小卡開著，備註自己跟著出現', True)
    g.evaluate("()=>kuriGo({d:Core.ymd(Date.now())})"); g.wait_for_selector('.sheet .leaf'); q = g.inner_text('.sheet .q:has-text("親師座談")'); shot('24-memo'); t('一天的清單有地點和備註', '圖書室' in q and '帶名單' in q); act('close')
    g.evaluate("()=>{const c=F.cal('My calendar','#888888',700,{prim:1,goo:0}),d=Core.ymd(Date.now());F.add('My calendar','放錯本的會議',d+'T15:00',d+'T16:00');kuriChanged()}"); g.wait_for_timeout(300); act('menu'); shot('25-stray'); act('rescue'); shot('26-ask'); g.locator('[data-a=answer][data-v="1"]').tap(); g.wait_for_timeout(400); r = [x for x in rows('放錯本的會議')]; t('搬到活動日曆', len(r) == 1 and r[0]['calendar_id'] == 5); act('menu'); t('搬完就不再提醒', g.locator('[data-a=rescue]').count() == 0); act('set'); g.select_option('#s-cal', label='家庭日曆'); act('close'); act('new'); t('設定裡可以換預設日曆', g.evaluate("()=>document.querySelector('#f-c').selectedOptions[0].textContent") == '家庭日曆'); act('close'); act('menu'); act('set'); shot('27-set'); g.select_option('#s-cal', label='活動日曆'); act('close')
    g.evaluate("k=>kuriGo({d:Core.ymd(Date.now()),add:1})"); g.wait_for_selector('#f-t'); t('從小工具新增', True); act('close'); g.evaluate("()=>kuriGo({d:Core.ymd(Date.now())})"); g.wait_for_selector('.sheet .leaf'); act('close')
    act('menu'); act('set'); g.locator('[data-a=theme][data-v=night]').tap(); act('close'); shot('16-night')
    g.set_viewport_size({'width': 360, 'height': 716}); g.evaluate("()=>{kuriTest.cfg.theme='day';const d=Date.now(),D=n=>Core.plus(Core.ymd(d),n);for(const n of[0,1,2,6,7])for(const[t,h]of[['晨間導護','07:30'],['九年級第八節課','16:10'],['全校教職員工會議','13:10'],['田徑隊移地訓練行前會','17:20']])F.add('會議研習',t+n,D(n)+'T'+h,D(n)+'T'+h.replace(/:../,':59'));F.add('全校行事曆','田徑隊外縣市移地訓練',D(5),D(9));kuriChanged()}"); g.wait_for_timeout(400); g.locator('.Pf [data-v=month]').tap(); g.wait_for_timeout(300); shot('18-month-full')
    line = "()=>{const A=[...document.querySelectorAll('.W')].flatMap(w=>[...w.querySelectorAll('.B')].map(b=>b.getBoundingClientRect()).map(b=>[...w.querySelectorAll('.ev')].map(e=>e.getBoundingClientRect()).filter(e=>Math.abs(e.left-b.left)<8).map(e=>Math.abs(e.left-b.left)))).flat();return [A.length,Math.max(...A)]}"
    n = g.evaluate("()=>Math.max(...[...document.querySelectorAll('.C')].map(c=>c.querySelectorAll('.ev').length))"); t(f'月檢視一格放得下五行（{n}）', n >= 5); l = g.evaluate(line); t(f'整天的和其他行程左邊對齊（{l}）', l[0] > 0 and l[1] < .6)
    t('一行看得到四個字', g.evaluate("()=>{const e=[...document.querySelectorAll('.C .ev span')][0],s=getComputedStyle(e);return e.clientWidth/parseFloat(s.fontSize)>=4}")); g.locator('.Pf [data-v=week]').tap(); g.wait_for_timeout(300); shot('19-week-full'); t('一週沒有超出', g.evaluate(fits)); act('menu'); act('set'); g.wait_for_timeout(200); shot('20-set')
    for k in (1, 2, 0): g.locator(f'[data-a=txt][data-v="{k}"]').tap(); act('close'); ok_ = g.evaluate(fits); g.locator('.Pf [data-v=month]').tap(); g.wait_for_timeout(200); t(f'字級 {k} 沒有超出', ok_ and g.evaluate(fits)); shot(f'21-txt{k}'); g.locator('.Pf [data-v=week]').tap(); act('menu'); act('set')
    act('close')
    for W, HH in [(360, 640), (412, 880)]: g.set_viewport_size({'width': W, 'height': HH}); g.wait_for_timeout(300); t(f'{W} 沒有超出', g.evaluate(fits)); shot(f'17-{W}')
    t('沒有程式錯誤：' + '；'.join(errs[:3]), not errs); b.close()
print(f'{ok}/{ok + bad} 通過'); sys.exit(1 if bad else 0)
