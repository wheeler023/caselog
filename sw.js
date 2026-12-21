// Makes the Case Log installable and quick to open. Only the app's own screens and icons are cached;
// patient data always comes live from Google and is never stored by this file.
const CACHE = 'caselog-v11';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;   // calls to Google pass straight through
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});

// Pushes carry no data (and no patient details). Your phone: the 7 pm rating reminder.
// A family phone asks the server for today's words (last case started, expected finish).
function famWords() {
  return caches.open('caselog-push').then(c => c.match('./__push')).then(r => r ? r.json() : null).then(cfg => {
    if (!cfg || cfg.role !== 'family') return null;
    const fallback = { title: 'Michael’s schedule', body: 'Open the app to see where the day stands.', tag: 'fam-day' };
    if (!cfg.api || !cfg.k) return fallback;
    return fetch(cfg.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: cfg.k, fn: 'wdPushMsg', args: [] }) })
      .then(r => r.json()).then(j => j && j.ok ? Object.assign({ tag: 'fam-day' }, j.ok) : fallback).catch(() => fallback);
  }).catch(() => null);
}
self.addEventListener('push', e => e.waitUntil(famWords().then(w => w
  ? self.registration.showNotification(w.title, { body: w.body, icon: './icon-192.png', badge: './icon-192.png', tag: w.tag, renotify: true })
  : self.registration.showNotification('Rate today’s cases', {
      body: 'Some of today’s cases still need a rating.', icon: './icon-192.png', badge: './icon-192.png', tag: 'rate-reminder', renotify: true }))));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => new URL(c.url).origin === location.origin);
    return w ? w.focus() : self.clients.openWindow('./');
  }));
});
