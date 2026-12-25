/* VCG Commissions service worker: caches the app shell only. API calls (POST to Apps Script) are never cached. */
var CACHE = 'vcg-commissions-shell-v1';
var SHELL = [
  './',
  './index.html',
  './manifest.json',
  './vcg-logo.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon.png',
  './pdf-lib.min.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return; // never intercept API POSTs
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // cross-origin (Apps Script) goes straight to the network

  if (req.mode === 'navigate') {
    // Network first for the page so updates show up; fall back to cached shell offline.
    event.respondWith(fetch(req).then(function (resp) {
      var copy = resp.clone();
      caches.open(CACHE).then(function (cache) { cache.put('./index.html', copy); });
      return resp;
    }).catch(function () {
      return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
    }));
    return;
  }

  // Cache first for static assets, refresh in the background.
  event.respondWith(caches.match(req).then(function (cached) {
    var network = fetch(req).then(function (resp) {
      if (resp && resp.ok) {
        var copy = resp.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return resp;
    }).catch(function () { return cached; });
    return cached || network;
  }));
});
