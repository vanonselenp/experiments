const prefix = `experiment:${self.registration.scope}:`;
const current = prefix+'1';
const assets = ['./','./index.html','./game.mjs','./sim.mjs','./view.mjs','./models.mjs','./three-0.180.0/three.module.min.js','./three-0.180.0/three.core.min.js','./manifest.webmanifest','./192.png','./512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(assets)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== current)
    .map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  if(event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(current).then(async cache =>
    await cache.match(event.request,{ignoreSearch:true}) || fetch(event.request)));
});
