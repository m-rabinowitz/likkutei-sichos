const CACHE='ls-v22';
const FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||r.url.includes('api.github.com'))return;
  // network first for the page (to get updates), cache fallback offline; cache-first for everything else
  if(r.mode==='navigate'||(r.url.startsWith(self.location.origin)&&r.url.split('?')[0].endsWith('.json'))){const isNav=r.mode==='navigate';const navKey=/viewer\.html$/.test(new URL(r.url).pathname)?'viewer.html':'index.html';e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(isNav?navKey:r,c))}return res}).catch(()=>caches.match(isNav?navKey:r)));return}
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&(r.url.startsWith(self.location.origin)||r.url.includes('fonts.g'))){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})));
});
