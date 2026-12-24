/* Service Worker — 小鱼家宴
   策略：页面 Network First，静态资源 Cache First，data.json 永远走网络
*/
const CACHE = 'xiaoyu-home-v38';
const ASSETS = [
  './',
  './index.html',
  './style.css?v=88',
  './app.js?v=67',
  './manifest.json',
  './robots.txt',
  './404.html',
  './assets/hero.webp',
  './assets/avatar.webp',
  './assets/icon-192.png',
  './assets/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // 开饭数字随时会被替换，永远走网络，不接管缓存
  if (/\/data\.json(\?|$)/.test(req.url)) return;

  // 抽奖台不接管缓存，永远取网络最新版
  if (/host\.(html|js)($|\?)/.test(req.url) || /newyear-fx\.js($|\?)/.test(req.url)) return;

  // 直播素材不接管缓存
  if (/\.(mp4|webm|m4a|mp3|m3u8)($|\?)/i.test(req.url) || req.headers.get('range')) return;

  // 页面优先取最新版，断网时回退到缓存
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((resp) => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE).then((cache) => cache.put(req, clone));
        }
        return resp;
      }).catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // 本地资源：Cache First
  e.respondWith(
    caches.match(req).then((cached) =>
      cached || fetch(req).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE).then((cache) => cache.put(req, clone));
        }
        return resp;
      })
    )
  );
});