# 在模擬手機上實際操作 App。行程放在本機日曆，用的是 Android 真正的日曆資料庫
import subprocess as sp, re, time, json, os, datetime as dt, atexit, urllib.request, xml.etree.ElementTree as ET
import websocket
os.makedirs('shots', exist_ok=True); log = []; done = False; ok = all_ = 0; P = 'tw.bacon.kuricalendar'
atexit.register(lambda: open('shots/log.txt', 'w').write('\n'.join(log + ([] if done else ['✗ 測試中途停掉']))))
def sh(c, t=60):
    try: return sp.run(['adb', 'shell', c], capture_output=True, text=True, timeout=t).stdout.strip()
    except sp.TimeoutExpired: return ''
def say(*a): print(*a, flush=True); log.append(' '.join(map(str, a)))
def T(n, c, more=''):
    global ok, all_; all_ += 1; ok += bool(c); say('✓' if c else '✗', n, '' if c else str(more)[:900])
def shot(n): time.sleep(1.2); open(f'shots/{n}.png', 'wb').write(sp.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)
def nodes():
    for _ in range(4):
        sh('uiautomator dump /sdcard/u.xml'); x = sp.run(['adb', 'exec-out', 'cat', '/sdcard/u.xml'], capture_output=True).stdout
        try: l = list(ET.fromstring(x).iter('node'))
        except ET.ParseError: time.sleep(1); continue
        if not any("isn't responding" in (n.get('text') or '') and '栗子' not in n.get('text') for n in l): return l
        for n in l:
            if n.get('text') in ('Close app', 'Wait'): a, b, c, d = map(int, re.findall(r'\d+', n.get('bounds'))); sh(f'input tap {(a + c) // 2} {(b + d) // 2}'); time.sleep(2); break
    return []
def find(t, tries=8):
    for _ in range(tries):
        for n in nodes():
            if re.search(t, n.get('text') or '') or re.search(t, n.get('content-desc') or ''):
                a, b, c, d = map(int, re.findall(r'\d+', n.get('bounds')))
                if c > a and d > b: return (a + c) // 2, (b + d) // 2
        time.sleep(1)
def tap(t, tries=8):
    p = find(t, tries)
    if not p: say('  找不到', t); return False
    sh(f'input tap {p[0]} {p[1]}'); time.sleep(1); return True
ws = None
def js(code, tries=3):
    """在 App 的畫面裡執行，只有測試版打得開。"""
    global ws
    for k in range(tries):
        try:
            if ws is None:
                pid = sh('pidof ' + P); sp.run(['adb', 'forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid], capture_output=True)
                l = json.loads(urllib.request.urlopen('http://127.0.0.1:9333/json', timeout=10).read()); ws = websocket.create_connection([x for x in l if x['type'] == 'page'][0]['webSocketDebuggerUrl'], timeout=90, suppress_origin=True)
            ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': f'(async()=>{{{code}}})()', 'awaitPromise': True, 'returnByValue': True}}))
            while True:
                r = json.loads(ws.recv())
                if r.get('id') == 1: break
            if 'exceptionDetails' in r['result']: return '錯誤：' + json.dumps(r['result']['exceptionDetails'], ensure_ascii=False)[:600]
            return r['result']['result'].get('value')
        except Exception as e: ws = None; time.sleep(2); err = repr(e)
    return '連不到：' + err
def setclock(t): sh(f"date {t:%m%d%H%M%Y.%S}"); time.sleep(2)
D = lambda d, h=0, m=0, s=0: dt.datetime(2027, 1, d, h, m, s); MS = lambda *a: int(D(*a).replace(tzinfo=dt.timezone(dt.timedelta(hours=8))).timestamp() * 1000); UTC = lambda d: int(dt.datetime(2027, 1, d, tzinfo=dt.timezone.utc).timestamp() * 1000)
sp.run(['adb', 'root']); time.sleep(4); sp.run(['adb', 'wait-for-device'])
for c in ['settings put global auto_time 0', 'settings put global hide_error_dialogs 1', 'settings put global window_animation_scale 0', 'settings put global transition_animation_scale 0', 'settings put system time_12_24 24', 'settings put secure immersive_mode_confirmations confirmed']: sh(c)
def zone():
    for _ in range(10):
        if sh('date +%z') == '+0800': return
        sh('service call alarm 3 s16 Asia/Taipei'); sh('setprop persist.sys.timezone Asia/Taipei'); time.sleep(3)
zone(); time.sleep(75); zone(); setclock(D(6, 9, 30)); sh('logcat -G 16M'); sh('logcat -b all -c'); say('時間', sh('date'))
# 本機日曆
AC = 'account_name=me@test&account_type=LOCAL'
def cal(name, color, lv=700):
    sh(f"content insert --uri 'content://com.android.calendar/calendars?caller_is_syncadapter=true&{AC}' --bind account_name:s:me@test --bind account_type:s:LOCAL --bind name:s:{name} --bind calendar_displayName:s:{name} --bind calendar_color:i:{color} --bind calendar_access_level:i:{lv} --bind ownerAccount:s:{name}@g --bind visible:i:1 --bind sync_events:i:1 --bind calendar_timezone:s:Asia/Taipei")
    return re.findall(r'_id=(\d+)', sh(f"content query --uri content://com.android.calendar/calendars --projection _id --where \"name='{name}'\""))[-1]
def add(c, t, b, e, rule='', all=0, bell=None, place=''):
    sh(f"content insert --uri content://com.android.calendar/events --bind calendar_id:i:{c} --bind title:s:{t} --bind dtstart:l:{b} --bind allDay:i:{all} --bind eventTimezone:s:{'UTC' if all else 'Asia/Taipei'} " + (f"--bind rrule:s:'{rule}' --bind duration:s:P{(e - b) // 1000}S" if rule else f'--bind dtend:l:{e}') + (f' --bind eventLocation:s:{place}' if place else ''))
    i = re.findall(r'_id=(\d+)', sh(f"content query --uri content://com.android.calendar/events --projection _id --where \"title='{t}'\""))[-1]
    for m in [bell] if bell is not None else []: sh(f'content insert --uri content://com.android.calendar/reminders --bind event_id:i:{i} --bind minutes:i:{m} --bind method:i:1')
    return i
K = cal('我的課表', -13388167); M = cal('會議研習', -12417548); F = cal('家庭日曆', -2614432); S = cal('全校行事曆', -765666); R = cal('節慶假日', -2818048, 200); L = cal('栗子測試', -6830362)
T('本機日曆建好', len({K, M, F, S, R, L}) == 6)
sh(f"content insert --uri 'content://com.android.calendar/colors?caller_is_syncadapter=true&{AC}' --bind account_name:s:me@test --bind account_type:s:LOCAL --bind data:s:x --bind color_type:i:1 --bind color_index:s:5 --bind color:i:-278483")
for t, d, a, b, by in [('一班英語', 4, (8, 25), (9, 10), 'MO,WE'), ('二班英語', 4, (9, 20), (10, 5), 'MO,WE'), ('一班英語課', 5, (10, 15), (11, 0), 'TU,TH')]: add(K, t, MS(d, *a), MS(d, *b), f'FREQ=WEEKLY;BYDAY={by};COUNT=12')
add(M, '教學研究會', MS(6, 10, 15), MS(6, 11, 55), 'FREQ=WEEKLY;BYDAY=WE;COUNT=6', bell=10, place='圖書室'); add(M, '數位學習公開課示範分享', MS(6, 13, 30), MS(6, 16, 30)); add(S, '期末午餐會議', MS(6, 14), MS(6, 15, 30)); add(F, '數學補習加強班', MS(4, 19), MS(4, 21), 'FREQ=WEEKLY;BYDAY=MO,TH;COUNT=10'); add(F, '鋼琴課', MS(8, 20), MS(8, 21), 'FREQ=WEEKLY;BYDAY=FR;COUNT=5'); add(S, '第三次段考', UTC(19), UTC(21), all=1, bell=1440); add(S, '紀念日', UTC(7), UTC(8), all=1)
print(sp.run(['adb', 'install', '-r', 'android/out/kuri-calendar-lab.apk'], capture_output=True, text=True))
def app(): global ws; ws = None; sh(f'am start -W -n {P}/.MainActivity'); time.sleep(4)
sh('input keyevent 3'); time.sleep(6); nodes(); app(); time.sleep(5); nodes(); shot('01-hello'); T('按讓栗子看日曆', tap('讓栗子看日曆')); shot('02-permission'); T('允許日曆', tap('^Allow$|^允許$')); time.sleep(4); shot('03-week')
T('看得到行程，栗子在第八格', find('教學研究會', 4) and js("return document.querySelectorAll('.cell').length") == 8, js("return document.body.innerText.slice(0,300)"))
n = js("return [kuriTest.db.cals.length, kuriTest.db.cals.filter(c=>c.w).length, kuriTest.db.ev.length]"); T('日曆六本、假日不能改', isinstance(n, list) and n[0] >= 6 and n[1] == n[0] - 1, n)
T('格子沒有超出', js("return [...document.querySelectorAll('.cell')].every(c=>c.scrollHeight<=c.clientHeight+1)&&document.documentElement.scrollWidth<=innerWidth") is True)
# 真正的日曆資料庫：新增、三種範圍、刪除、復原
CHECK = """const c='%s',z='Asia/Taipei',out=[],d=n=>Core.plus('2027-01-06',n),call=q=>KuriPhone.call({c,z,...q}),
list=async()=>(await call({a:'pull',from:d(0)+'T00:00:00+08:00',to:d(40)+'T00:00:00+08:00'})).events.filter(e=>e.c===c).sort((a,b)=>Core.ready(a).S-Core.ready(b).S),
sig=async()=>(await list()).map(e=>{const r=Core.ready(e);return Core.gap(d(0),r.ds)+'@'+(e.a?'整天':Core.hm(r.S)+'-'+Core.hm(r.E))+e.t.slice(4)}).join(' '),
want=async(n,f,x)=>{let g;try{await f();g=await sig()}catch(e){g='錯誤 '+e.message}out.push([n,g===x,g])},nth=async i=>(await list())[i],on=(e,x)=>({id:e.id,r:e.r,...x});let u;
await want('新增重複',async()=>call({a:'add',v:{t:'栗子檢查',s:d(1)+'T10:00',e:d(1)+'T11:00',rr:['RRULE:FREQ=WEEKLY;COUNT=4'],m:[10]}}),'1@10:00-11:00 8@10:00-11:00 15@10:00-11:00 22@10:00-11:00');
await want('只改一次',async()=>call({a:'edit',...on(await nth(1),{scope:'one'}),v:{s:d(9)+'T13:00',e:d(9)+'T14:30'}}),'1@10:00-11:00 9@13:00-14:30 15@10:00-11:00 22@10:00-11:00');
out.push(['改過那次還有提醒',JSON.stringify((await nth(1)).m)==='[10]',JSON.stringify(await nth(1))]);
await want('同一次再改',async()=>call({a:'edit',...on(await nth(1),{scope:'one'}),v:{s:d(9)+'T13:00',e:d(9)+'T14:00'}}),'1@10:00-11:00 9@13:00-14:00 15@10:00-11:00 22@10:00-11:00');
await want('這次和以後',async()=>call({a:'edit',...on(await nth(2),{scope:'next'}),v:{t:'栗子檢查乙'}}),'1@10:00-11:00 9@13:00-14:00 15@10:00-11:00乙 22@10:00-11:00乙');
await want('全部換時間',async()=>call({a:'edit',...on(await nth(3),{scope:'all'}),v:{s:d(23)+'T08:30',e:d(23)+'T09:00'}}),'1@10:00-11:00 9@13:00-14:00 16@8:30-9:00乙 23@8:30-9:00乙');
await want('刪一次',async()=>{u=(await call({a:'del',...on(await nth(3),{scope:'one'})})).undo},'1@10:00-11:00 9@13:00-14:00 16@8:30-9:00乙');
await want('復原那一次',async()=>call({a:'back',...u}),'1@10:00-11:00 9@13:00-14:00 16@8:30-9:00乙 23@8:30-9:00乙');
await want('一次改成整天',async()=>call({a:'edit',...on(await nth(0),{scope:'one'}),v:{s:d(1),e:d(2)}}),'1@整天 9@13:00-14:00 16@8:30-9:00乙 23@8:30-9:00乙');
await want('刪這次和以後',async()=>{const e=await nth(3);u=(await call({a:'del',...on(e,{scope:'next'})})).undo},'1@整天 9@13:00-14:00 16@8:30-9:00乙');
await want('全部刪除',async()=>{for(let i=0;i<9;i++){const e=await nth(0);if(!e)break;await call({a:'del',...on(e,{scope:'all'})})}},'');
await want('單次：新增整天',async()=>call({a:'add',v:{t:'栗子檢查丙',s:d(3),e:d(5),k:'5'}}),'3@整天丙');
await want('單次：換成有時間',async()=>call({a:'edit',id:(await nth(0)).id,v:{s:d(3)+'T07:00',e:d(3)+'T08:15',l:'教室'}}),'3@7:00-8:15丙');
await want('單次：刪除',async()=>{u=(await call({a:'del',id:(await nth(0)).id})).undo},'');
await want('單次：復原',async()=>call({a:'back',...u}),'3@7:00-8:15丙');
out.push(['復原後地點、顏色、提醒都在',await nth(0).then(e=>e.l==='教室'&&e.k==='5'&&JSON.stringify(e.m)==='[1440]'),JSON.stringify(await nth(0))]);
await want('單次：變成重複',async()=>call({a:'edit',id:(await nth(0)).id,v:{rr:['RRULE:FREQ=DAILY;COUNT=2']}}),'3@7:00-8:15丙 4@7:00-8:15丙');
await want('換日曆',async()=>{const e=await nth(0);await call({a:'edit',...on(e,{scope:'all'}),to:'%s',v:{t:'栗子檢查搬'}})},'');
const m=(await KuriPhone.call({a:'find',q:'栗子檢查搬',from:d(0)+'T00:00:00+08:00',to:d(9)+'T00:00:00+08:00'})).events;out.push(['搬過去了，也搜尋得到',m.length===2&&m[0].c==='%s',JSON.stringify(m)]);await KuriPhone.call({a:'del',c:m[0].c,id:m[0].id,r:m[0].r,scope:'all'});
let w='';try{await KuriPhone.call({a:'add',c:'%s',z,v:{t:'不行',s:d(1),e:d(2)}})}catch(e){w=e.message}out.push(['唯讀日曆擋下來',w==='forbidden',w]);return out""" % (L, M, M, R)
def check(name):
    r = js(CHECK)
    if isinstance(r, list): [T(f'{name}：{a}', b, g) for a, b, g in r]
    else: T(name, False, r)
check('沒同步過的')
# 再來一次，這次假裝已經和 Google 同步過：一新增就補上同步編號
import threading
stop = False
def mark():
    while not stop:
        sh(f"content update --uri 'content://com.android.calendar/events?caller_is_syncadapter=true&{AC}' --bind _sync_id:s:g1 --bind dirty:i:0 --where \"title='栗子檢查' AND rrule IS NOT NULL AND _sync_id IS NULL\""); time.sleep(.3)
th = threading.Thread(target=mark); th.start()
CHECK = CHECK.replace("await want('只改一次'", "await new Promise(r=>setTimeout(r,6000));out.push(['有同步編號了',JSON.parse(KuriCal.row(+(await nth(0)).r)).sy===1,KuriCal.row(+(await nth(0)).r)]);await want('只改一次'")
CHECK = CHECK.replace("await want('這次和以後'", """await want('刪沒改過的一次',async()=>{u=(await call({a:'del',...on(await nth(2),{scope:'one'})})).undo},'1@10:00-11:00 9@13:00-14:00 22@10:00-11:00');
await want('復原沒改過的一次',async()=>call({a:'back',...u}),'1@10:00-11:00 9@13:00-14:00 15@10:00-11:00 22@10:00-11:00');
await want('刪改過的一次',async()=>{u=(await call({a:'del',...on(await nth(1),{scope:'one'})})).undo},'1@10:00-11:00 15@10:00-11:00 22@10:00-11:00');
await want('復原改過的一次',async()=>call({a:'back',...u}),'1@10:00-11:00 9@13:00-14:00 15@10:00-11:00 22@10:00-11:00');
await want('改第四次',async()=>call({a:'edit',...on(await nth(3),{scope:'one'}),v:{s:d(22)+'T12:00',e:d(22)+'T13:00'}}),'1@10:00-11:00 9@13:00-14:00 15@10:00-11:00 22@12:00-13:00');
await want('這次和以後'""")
check('同步過的'); stop = True; th.join()
# 畫面操作
app(); T('新增', tap('^新增$')); time.sleep(1); sh('input text Dentist'); time.sleep(1); shot('04-new'); js("document.querySelector('[data-a=save]').click()"); time.sleep(2); q = sh("content query --uri content://com.android.calendar/events --projection title:dtstart --where \"title='Dentist'\""); T('從畫面新增存進手機日曆', 'Dentist' in q, q); shot('05-added')
T('點一天看整天', tap('^教學研究會$|10:15 教學研究會|教學研究會')); shot('06-tap'); sh('input keyevent 4'); time.sleep(1)
add(F, '爺爺生日', UTC(9), UTC(10), all=1); time.sleep(4); T('別的地方加的行程自己出現', js("return document.body.innerText.includes('爺爺生日')") is True); shot('07-live')
i = add(M, '補充資料', UTC(8), UTC(9), all=1); time.sleep(4); sh(f"content update --uri content://com.android.calendar/events/{i} --bind eventLocation:s:視聽教室 --bind description:s:記得帶電腦"); time.sleep(4)
T('別的 App 後來補的地點和備註也會進來', js("const e=kuriTest.db.ev.find(e=>e.t==='補充資料');return e&&e.l==='視聽教室'&&e.d==='記得帶電腦'") is True, js("return JSON.stringify(kuriTest.db.ev.find(e=>e.t==='補充資料'))")); js("kuriGo({d:'2027-01-08'})"); time.sleep(1); shot('07b-memo'); T('一天的清單看得到地點和備註', js("const t=document.querySelector('.sheet .leaf').innerText;return t.includes('視聽教室')&&t.includes('記得帶電腦')") is True); js("document.querySelector('[data-a=close]').click()")
T('不會和 Google 同步的日曆有標出來', js("return kuriTest.db.cals.every(c=>c.loc===1&&!c.p)") is True)
for v in ['day', 'weeks', 'month']: js(f"document.querySelector('.Pf [data-v={v}]').click()"); time.sleep(1); shot('08-' + v)
js("document.querySelector('.Pf [data-v=week]').click()")
# 提醒
js("document.querySelector('[data-a=menu]').click()"); time.sleep(1); shot('09-menu'); js("document.querySelector('[data-a=set]').click()"); time.sleep(1); js("document.querySelector('[data-a=bellset]').click()"); time.sleep(2); shot('10-notify'); tap('^Allow$|^允許$', 4); time.sleep(2); T('提醒打開了', js("return kuriTest.cfg.bell") is True and 'granted=true' in sh(f'dumpsys package {P} | grep POST_NOTIFICATIONS')); shot('11-set')
sh('input keyevent 4'); time.sleep(1); sh('input keyevent 3'); time.sleep(4); sh('am kill ' + P)
def notes(): return sh('dumpsys notification --noredact | grep -E "NotificationRecord|android.title=|android.text=" | grep -A2 bacon')
a = sh("dumpsys alarm | grep -B1 -A5 'kuricalendar.RING' | head -14"); T('鬧鐘排好了', 'RING' in a, a)
setclock(D(6, 10, 4, 55)); time.sleep(4); shot('12-headsup'); time.sleep(8); n = notes(); T('會議前 10 分鐘提醒', '教學研究會' in n and '圖書室' in n and '10 分鐘後' in n, n)
sh('cmd statusbar expand-notifications'); time.sleep(2); shot('13-shade'); T('點通知打開那一天', tap('^教學研究會$')); time.sleep(5); ws = None; shot('14-open'); T('打開的是那件行程', js("const p=document.querySelector('#pop');return p.getBoundingClientRect().height>50&&p.innerText.includes('教學研究會')") is True, js("return document.querySelector('#pop').outerHTML.slice(0,300)")); shot('14b-open')
sh('input keyevent 3'); time.sleep(2); sh('am kill ' + P); i = add(M, '臨時會議', MS(6, 10, 30), MS(6, 11), bell=5); time.sleep(16); setclock(D(6, 10, 24, 55)); time.sleep(12); n = notes(); T('App 沒開時，新同步進來的也會提醒', '臨時會議' in n, n + sh("dumpsys jobscheduler | grep -A12 kuricalendar | head -30"))
setclock(D(18, 7, 30)); sh('am broadcast -a android.intent.action.BOOT_COMPLETED -p ' + P); time.sleep(6); n = notes(); T('整天的事前一天提醒', '第三次段考' in n and '明天' in n, n); setclock(D(6, 10, 30)); sh('cmd notification cancel_all')
# 小工具
print(sp.run(['adb', 'install', '-r', 'tests/host/host.apk'], capture_output=True, text=True)); sh('appwidget grantbind --package t.host --user 0')
def widgets(k, n): sh(f'am start -S -W -n t.host/.Main --es set {k}'); time.sleep(6); shot(n)
widgets('book', '15-book'); T('小工具放得上去', not find('bind failed', 1) and find('1/6 星期三', 3)); T('小工具翻下週', tap('^往後$')); time.sleep(3); T('翻過去了', find('1/13 星期三', 3)); shot('16-book-next')
T('點一天打開 App', tap('1/13 星期三')); time.sleep(6); ws = None; shot('17-from-widget'); T('翻到 1/13', js("return document.querySelector('.sheet .leaf h3')?.innerText.startsWith('13')") is True)
widgets('month', '18-month'); widgets('next', '19-next'); T('小工具新增', tap('^新增行程$')); time.sleep(6); ws = None; T('打開新增畫面', js("return !!document.querySelector('#f-t')") is True); sh('input keyevent 4')
add(F, '小工具看得到我', MS(6, 18), MS(6, 19)); widgets('next', '20-next-live'); setclock(D(6, 19, 30)); time.sleep(3); widgets('book', '21-book-night'); app(); js("kuriTest.cfg.wbg='clear';document.querySelector('[data-a=today]').click()"); js("KuriCal.prefs(JSON.stringify({clear:true,first:0,ink:{}}))"); time.sleep(2); setclock(D(6, 10, 30)); widgets('book', '22-book-clear'); widgets('next', '23-next-clear')
app(); shot('24-again'); T('重開還在', find('教學研究會', 4)); sh('input keyevent 3'); time.sleep(1); sh('input swipe 500 1800 500 500 200'); time.sleep(1); shot('25-apps')
c = sh(f"logcat -d | grep -E 'Process: {P}|ANR in {P}|E Kuri|W Kuri|chromium.*(Uncaught|ERROR:CONSOLE)' | grep -v 'forbidden' | head -20"); T('沒有當機或錯誤訊息', not c, c); c = sh('logcat -b crash -d | grep -i bacon | head'); T('當機紀錄是空的', not c, c)
say(f'{ok}/{all_} 通過'); done = True
