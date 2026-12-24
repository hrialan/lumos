export const day = 86400000
let db

export function openDB(){
  return new Promise((resolve,reject)=>{
    const req = indexedDB.open('lumos',1)
    req.onupgradeneeded = ()=>{
      for(const name of ['photos','originals','albums','preferences']) req.result.createObjectStore(name)
    }
    req.onerror = ()=>reject(req.error)
    req.onsuccess = ()=>{
      db=req.result
      db.onversionchange=()=>db.close()
      resolve()
    }
  })
}

// Une transaction unique pour que l'original et sa fiche restent indissociables.
function transact(names,mode,run){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(names,mode)
    let result
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(tx.error)
    try{
      run(...names.map(name=>tx.objectStore(name)),value=>{result=value})
    }catch(error){
      tx.abort()
      reject(error)
    }
  })
}
const stores=['photos','originals','albums']
export function read(name,id){
  return transact([name],'readonly',(store,done)=>{
    store.get(id).onsuccess=e=>done(e.target.result)
  })
}
export function put(name,id,value){
  return transact([name],'readwrite',store=>store.put(value,id))
}
// WebKit peut refuser la sérialisation des Blob, notamment en session éphémère.
export async function savePhoto(photo,file){
  const bytes=await file.arrayBuffer()
  const thumb=await photo.thumb.arrayBuffer()
  return transact(stores,'readwrite',(photos,originals,albums)=>{
    originals.add({bytes,type:file.type},photo.id)
    photos.add({...photo,thumb},photo.id)
    if(photo.album) albums.put(photo.album,photo.album.id)
  })
}
export function patchPhoto(id,changes){
  return transact(stores,'readwrite',(photos,_,albums)=>{
    photos.get(id).onsuccess=e=>{
      const current=e.target.result
      if(!current || current.expires<=Date.now()) return
      photos.put({...current,...changes},id)
      if(changes.album) albums.put(changes.album,changes.album.id)
    }
  })
}
function remove(photos,originals,id){
  photos.delete(id)
  originals.delete(id)
}
export function deleteItem(id,isAlbum){
  return transact(stores,'readwrite',(photos,originals,albums)=>{
    if(!isAlbum) return remove(photos,originals,id)
    albums.delete(id)
    photos.getAll().onsuccess=e=>{
      for(const p of e.target.result) if(p.album?.id===id) remove(photos,originals,p.id)
    }
  })
}
export function snapshot(){
  return transact(stores,'readwrite',(photos,originals,albums,done)=>{
    const all=photos.getAll()
    albums.getAll().onsuccess=e=>{
      const now=Date.now(), live=[], expiredAlbums=new Set()
      for(const p of all.result){
        if(p.expires>now) live.push({...p,thumb:new Blob([p.thumb],{type:'image/jpeg'})})
        else{
          remove(photos,originals,p.id)
          expiredAlbums.add(p.album?.id)
        }
      }
      const used=new Set(live.map(p=>p.album?.id))
      const groups=e.target.result.filter(a=>{
        if(used.has(a.id) || (!expiredAlbums.has(a.id) && a.created+30*day>now)) return true
        albums.delete(a.id)
        return false
      })
      done({live,groups})
    }
  })
}
