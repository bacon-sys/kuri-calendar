#!/usr/bin/env python3
"""用 web/kuri.js 畫出圖示、通知、小工具要用的圖。改了畫法後執行：python3 android/images.py（要有 playwright、Pillow）"""
import base64, io, os, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent; OUT = R / 'android/res/drawable-nodpi'; exe = {'executable_path': '/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}
PAGE = """c=>{const x=c.getContext('2d'),t=document.createElement('canvas');x.fillStyle='rgba(60,34,10,.25)';x.beginPath();x.roundRect(76,112,360,352,40);x.fill();x.fillStyle='#FFF8EA';x.beginPath();x.roundRect(76,98,360,356,40);x.fill();x.save();x.clip();x.fillStyle='#A85B24';x.fillRect(76,98,360,66);x.restore();for(const q of[150,362]){x.fillStyle='#FBEFD6';x.strokeStyle='#8C673B';x.lineWidth=9;x.beginPath();x.roundRect(q-14,66,28,70,14);x.fill();x.stroke()}Kuri.draw(t,{seeds:0,pose:0});const w=330,h=w*262/250;x.drawImage(t,256-w/2,452-h*.93,w,h)}"""
with sync_playwright() as p:
    b = p.chromium.launch(**exe); g = b.new_page(device_scale_factor=3); g.set_content('<body></body>'); g.add_script_tag(path=str(R / 'web/kuri.js'))
    def grab(js): return Image.open(io.BytesIO(base64.b64decode(g.evaluate("()=>{const c=document.createElement('canvas');" + js + ";return c.toDataURL('image/png')}").split(',')[1]))).convert('RGBA')
    def crop(im): return im.crop(im.getchannel('A').point(lambda a: 255 if a > 12 else 0).getbbox())
    def fit(im, m): im = im.copy(); im.thumbnail((m, m), Image.LANCZOS); return im
    fit(crop(grab('Kuri.draw(c,{seeds:0,pose:0})')), 420).save(OUT / 'k_sit.webp', quality=86, method=6)
    fit(crop(grab("c.style.width=c.style.height='300px';document.body.append(c);Kuri.icon(c);c.remove()")), 300).save(OUT / 'k_head.webp', quality=88, method=6)
    i = crop(grab('c.width=c.height=512;(' + PAGE + ')(c)')); im = Image.new('RGBA', (432, 432)); k = fit(i, 262); im.alpha_composite(k, ((432 - k.width) // 2, (432 - k.height) // 2)); im.save(OUT / 'icon_fg.webp', quality=92, method=6); b.close()
