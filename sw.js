/* interlinked: кеш оболочки сайта. Данные пары и фото сюда не попадают. */
const VERSION = 'il-v15-2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest',
  'css/01-main.css', 'css/02-v8-profile-avatar-overrides.css', 'css/03-v9-css.css', 'css/04-v10-layout-fixes.css',
  'css/05-v11-fixes.css', 'css/06-v12-profile-only.css', 'css/07-fly.css',
  'js/supabase-2.120.0.js', 'js/01-app.js', 'js/02-v8-profile-avatar-script.js', 'js/03-v11-inputs.js', 'js/04-fly.js', 'js/05-astro-texts.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.includes('/api/')) return;   // supabase и чужие сайты не трогаем
  const put = res => { if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; };
  if (req.mode === 'navigate') {            // страница: сначала сеть, без сети — сохранённая копия
    e.respondWith(fetch(req).then(put).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  if (url.pathname.includes('/assets/') || url.pathname.endsWith('eph9.js') || url.pathname.includes('supabase-')) {   // картинки: сначала кеш
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(put)));
    return;
  }
  // стили и скрипты: мгновенно из кеша, а свежая версия подтягивается в фоне
  e.respondWith(caches.match(req).then(r => { const net = fetch(req).then(put).catch(() => r); return r || net; }));
});
