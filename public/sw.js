const prefix='lumos-shell-'
const cacheName=prefix+'v1'
const files=['./','./index.html','./style.css','./app.js','./icons.js','./db.js','./zip.js','./manifest.webmanifest','./logo.svg','./keys.svg','./parking.svg','./hills.jpg','./empty.svg','./icon-180.png','./icon-192.png','./icon-512.png']
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))))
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
