# 電腦版換新版的測試：先裝第 1 版，再把檔案換成第 2 版，看畫面會不會自己換
import time, http.server, threading, functools, shutil, tempfile, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = tempfile.mkdtemp(); shutil.copytree(ROOT + '/web', D, dirs_exist_ok=True)
def ver(n):
    s = open(ROOT + '/web/sw.js').read().replace("VERSION'", f"{n}'"); open(D + '/sw.js', 'w').write(s); c = open(ROOT + '/web/index.html').read(); open(D + '/index.html', 'w').write(c.replace('<body', f'<body data-v="{n}"', 1))
    a = open(ROOT + '/web/app.js').read(); assert "location.protocol === 'https:'" in a; open(D + '/app.js', 'w').write(a.replace("location.protocol === 'https:'", 'true'))
ver(1); H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=D); H.log_message = lambda *a: None; s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None); g = b.new_context(bypass_csp=True).new_page(); U = f'http://127.0.0.1:{s.server_port}/'
    g.goto(U); g.wait_for_function('navigator.serviceWorker.controller', timeout=15000); g.reload(); v1 = g.evaluate('document.body.dataset.v'); time.sleep(1.2); ver(2); g.reload()  # 測試伺服器的檔案時間只到秒，同一秒換版瀏覽器會以為沒變
    try: g.wait_for_function("document.body.dataset.v==='2'", timeout=20000); ok = True
    except Exception: ok = False
    print('✓' if v1 == '1' and ok else '✗', '打開一次就自己換成新版', v1, ok); b.close()
sys.exit(0 if ok else 1)
