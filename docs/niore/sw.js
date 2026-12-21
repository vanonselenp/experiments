const prefix = `experiment:${self.registration.scope}:`;
const current = prefix+'2';
const assets = ['./','./index.html','./game.mjs','./sim.mjs','./view.mjs','./models.mjs','./three-0.180.0/three.module.min.js','./three-0.180.0/three.core.min.js','./manifest.webmanifest','./192.png','./512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(assets.map(url => new Request(url,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== current)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if(event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  // Fresh files whenever the network answers; the saved copy only when it does not
  event.respondWith(caches.open(current).then(async cache => {
    const saved = await cache.match(event.request,{ignoreSearch:true});
    try {
      const fresh = await fetch(event.request.url,{cache:'no-cache',signal:saved && AbortSignal.timeout(5000)});
      if(fresh.ok) await cache.put(event.request.url.split('?')[0],fresh.clone());
      return fresh.ok || !saved ? fresh : saved;
    } catch(error) {
      if(saved) return saved;
      throw error;
    }
  }));
});
