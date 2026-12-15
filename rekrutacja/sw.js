// CCTVG Rekrutacja – praca offline po instalacji. Dane są w IndexedDB, SW trzyma tylko pliki aplikacji.
const C='cctvg-rek-v10',FILES=['/rekrutacja/','/rekrutacja/manifest.webmanifest','/rekrutacja/icon.svg','/rekrutacja/icon-192.png','/rekrutacja/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith('/rekrutacja/'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&!u.search){const cp=r.clone();caches.open(C).then(c=>c.put(u.pathname==='/rekrutacja/index.html'?'/rekrutacja/':e.request,cp))}return r}).catch(()=>caches.match(u.pathname.endsWith('/')||u.pathname.endsWith('.html')?'/rekrutacja/':e.request)))});
