// 讓網頁版沒有網路也能開。發布時 VERSION 會換成版本號，手機才會抓新的。
const NAME = 'kuri-calendar-VERSION', FILES = ['./', 'style.css', 'core.js', 'when.js', 'kuri.js', 'phone.js', 'app.js', 'huninn.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-180.png', 'icon-512.png'];
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('kuri-calendar-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
// 點了電腦的提醒：叫出栗子，翻到那一天
addEventListener('notificationclick', e => { e.notification.close(); const d = e.notification.data; e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(c => c.url.startsWith(registration.scope)); if (!c) return clients.openWindow('./'); c.postMessage({ kuri: d }); return c.focus(); })); });
