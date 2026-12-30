// Network-first navigation keeps new deployments current; never cache auth or API traffic.
const CACHE='soul-harvest-shell-v1';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','./manifest.webmanifest','./soul-harvest-logo.webp','./soul-harvest-icon.png'])));});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope)||u.pathname.endsWith('/version.json')||e.request.headers.has('authorization'))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./')));return;}
 if(!/\/(assets\/[^/]+\.(js|css|woff2)|soul-harvest-(logo\.webp|icon\.png)|manifest\.webmanifest)$/.test(u.pathname))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(()=>caches.match(e.request)));
});