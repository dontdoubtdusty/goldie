// Offline helper for Big Goldie. Every app file is saved on install. The newest copy is used when the internet answers
// within 1.5 seconds, otherwise the saved copy opens (net.js). Research is never stored here: it lives in localStorage.
// When the file list changes, bump VERSION.
importScripts('net.js');
const VERSION = 'v2', CACHE = 'big-goldie-' + VERSION;
const APP_FILES = ['./', './guard.js', './feedback.js', './sync.js', './net.js', './manifest.webmanifest', './goldie-192.png', './goldie-512.png', './goldie-apple-180.png', './fonts/fredoka-latin.woff2', './fonts/nunito-latin.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting())));
// Drops older copies of this app only
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('big-goldie-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  // The number service always goes to the network, so an old answer never passes for a new one
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.endsWith('/sec')) return;
  e.respondWith(netFirst(e, CACHE, { ignoreSearch: true }));
});
