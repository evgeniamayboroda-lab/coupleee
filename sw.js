/* interlinked: сохранённая копия оболочки сайта. Данные пары и фото сюда не попадают.
   Как это работает: сайт открывается из сохранённой копии мгновенно, а свежая версия
   скачивается в фоне и показывается при следующем запуске. Все файлы оболочки при этом
   всегда одной версии. При каждом обновлении сайта меняйте VERSION. */
const VERSION = 'il-v16-1';
const SHELL = ['index.html', 'manifest.webmanifest',
  'css/01-main.css', 'css/02-v8-profile-avatar-overrides.css', 'css/03-v9-css.css', 'css/04-v10-layout-fixes.css',
  'css/05-v11-fixes.css', 'css/06-v12-profile-only.css', 'css/07-fly.css',
  'js/supabase-2.120.0.js', 'js/01-app.js', 'js/02-v8-profile-avatar-script.js', 'js/03-v11-inputs.js',
  'js/05-astro-texts.js', 'js/04-fly.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.includes('/api/')) return;   // supabase и чужие сайты не трогаем
  const ok = res => res && res.ok && res.type === 'basic';
  const isPage = req.mode === 'navigate';
  const key = isPage ? 'index.html' : req;
  const heavy = url.pathname.includes('/assets/') || url.pathname.endsWith('eph9.js') || url.pathname.includes('supabase-');
  e.respondWith(caches.open(VERSION).then(cache => cache.match(key).then(hit => {
    if (hit && heavy) return hit;                       // картинки и библиотеки не меняются: только из копии
    const fresh = fetch(isPage ? new Request('index.html', { cache: 'no-cache' }) : req)
      .then(res => { if (ok(res)) cache.put(key, res.clone()); return res; });
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }   // мгновенно из копии, свежее — в фоне
    return fresh;
  })));
});
