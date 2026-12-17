const version='smena-121';
const files=["./","./app.js?v=121","./engine.js?v=121","./roster.js?v=121","./lore.js?v=121","./styles.css?v=121","./loyal.webp","./rebel.webp","./throne.webp","./hive1.webp","./hive2.webp","./humans.webp","./orks.webp","./endgame.webp","./xenos.webp","./ancients.webp","./mars.webp","./alien.webp","./ascended.webp","./mark.svg","./icon-192.png","./icon-512.png","./app.webmanifest","./rubik-latin-wght-normal.woff2","./rubik-cyrillic-wght-normal.woff2"];
self.addEventListener('install',e=>e.waitUntil((async()=>{const cache=await caches.open(version);await cache.addAll(files);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('smena-')&&k!==version)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    const cache=await caches.open(version);
    try {
      if(e.request.mode==='navigate')return await fetch(e.request);
      return (await cache.match(e.request))||await fetch(e.request)
    }catch(error){return (await cache.match(e.request.mode==='navigate'?'./':e.request))||Response.error()}
  })())
});
