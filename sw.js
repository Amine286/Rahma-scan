/* sw.js — يجعل التطبيق يعمل بلا إنترنت. غيّر VERSION بعد أي تعديل على الملفات. */
var VERSION = 'sm-v27';
var SHELL = ['./', 'index.html', 'admin.html', 'worker.html', 'manifest.json', 'css/app.css',
  'js/config.js', 'js/util.js', 'js/store.js', 'js/products.js', 'js/barcode.js', 'js/scanner.js', 'js/list.js', 'js/supa.js', 'js/promo.js', 'js/offers.js', 'js/bulk.js', 'js/stock.js', 'js/alias.js', 'js/xlsx.js', 'js/admin4.js', 'js/lang.js', 'js/pwa.js', 'js/admin3.js', 'js/app.js', 'js/admin.js', 'js/admin2.js', 'js/worker.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon.png', 'icons/logo.png'];
var IMG = 'sm-img-v1';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () { /* ملف غير موجود: نتجاهله */ }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION && k !== IMG; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function trimImages() {
  caches.open(IMG).then(function (c) { c.keys().then(function (ks) { if (ks.length > 40) ks.slice(0, ks.length - 40).forEach(function (k) { c.delete(k); }); }); });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // صور البانرات من Supabase Storage: من الذاكرة أولاً
  if (url.pathname.indexOf('/storage/v1/object/public/') !== -1) {
    e.respondWith(caches.open(IMG).then(function (c) {
      return c.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (r) { if (r && r.ok && r.type !== 'opaque') { c.put(req, r.clone()); trimImages(); } return r; });
      });
    }));
    return;
  }
  if (url.origin !== location.origin) return;                 // REST / Auth: مباشرة بلا تخزين
  if (url.pathname.indexOf('/data/') !== -1) return;          // ملف المنتجات: التطبيق يديره في IndexedDB
  // باقي الملفات: من الذاكرة فوراً مع تحديث في الخلفية
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (r) { if (r && r.ok) c.put(req, r.clone()); return r; }).catch(function () { return hit || (req.mode === 'navigate' ? c.match('index.html') : undefined); });
      return hit || net;
    });
  }));
});
