// Bluff PWA: only a static offline notice is cached. Never cache API responses,
// account sessions, role/word data, game HTML or app bundles that could become stale.
const CACHE='bluff-offline-v1';
const OFFLINE='/offline.html';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.add(new Request(OFFLINE,{cache:'reload'}))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bluff-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==self.location.origin||!['/','/index.html'].includes(url.pathname)||url.searchParams.has('tv'))return;
 event.respondWith(fetch(req).catch(async()=>await (await caches.open(CACHE)).match(OFFLINE)||new Response('Bluff requires an internet connection. Reconnect and try again.',{headers:{'Content-Type':'text/plain; charset=utf-8'}})));
});
