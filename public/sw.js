const prefix='lumos-shell-'
// Une actualisation manuelle construit un cache distinct, même à version identique.
const refresh=new URL(self.location.href).searchParams.get('refresh')
const cacheName=prefix+'v1'+(refresh ? '-'+refresh : '')
const files=['./','./index.html','./style.css','./app.js','./icons.js','./db.js','./zip.js','./manifest.webmanifest','./logo.svg','./keys.svg','./parking.svg','./hills.jpg','./empty.svg','./empty-album.svg','./icon-180.png','./icon-192.png','./icon-512.png']
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName)
    // Même version pour toutes les ressources, y compris derrière le CDN.
    await cache.addAll(files.map(path=>new Request(path+'?v='+cacheName,{cache:'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()) if(name.startsWith(prefix)&&name!==cacheName) await caches.delete(name)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  if(event.request.method==='GET' && event.request.url.startsWith(self.registration.scope)){
    event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(event.request,{ignoreSearch:true})||fetch(event.request)))
  }
})
