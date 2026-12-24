export const day = 86400000
let db

export function openDB(){
  return new Promise((resolve,reject)=>{
    const req = indexedDB.open('lumos',1)
    let firstVisit=false
    req.onupgradeneeded = event=>{
      firstVisit=event.oldVersion===0
      for(const name of ['photos','originals','albums','preferences']) req.result.createObjectStore(name)
    }
    req.onerror = ()=>reject(req.error)
    req.onsuccess = ()=>{
      db=req.result
      db.onversionchange=()=>db.close()
      resolve(firstVisit)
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
export function deadline(photo,album){
  return album?.expires ? Math.min(album.expires,photo.created+30*day) : photo.expires
}

// Relire l’album dans la transaction pour éviter de recréer un album expiré.
function writePhoto(photos,albums,photo){
  if(!photo.album) return photos.put(photo,photo.id)
  albums.get(photo.album.id).onsuccess=e=>{
    const album=e.target.result
    const expires=deadline(photo,album)
    if(!album || expires<=Date.now()) return photos.transaction.abort()
    photos.put({...photo,album,expires},photo.id)
  }
}
export function changeAlbumExpiry(id,expires){
  return transact(stores,'readwrite',(photos,originals,albums)=>{
    albums.get(id).onsuccess=e=>{
      const album=e.target.result
      const now=Date.now()
      if(!album || album.expires<=now || expires<=now || expires>album.created+30*day){
        return albums.transaction.abort()
      }
      album.expires=expires
      albums.put(album,id)
      photos.getAll().onsuccess=event=>{
        for(const p of event.target.result){
          if(p.album?.id!==id) continue
          if(p.expires<=now) remove(photos,originals,p.id)
          else photos.put({...p,album,expires:deadline(p,album)},p.id)
        }
      }
    }
  })
}
// WebKit peut refuser la sérialisation des Blob, notamment en session éphémère.
export async function savePhoto(photo,file){
  const bytes=await file.arrayBuffer()
  const thumb=await photo.thumb.arrayBuffer()
  return transact(stores,'readwrite',(photos,originals,albums)=>{
    originals.add({bytes,type:file.type},photo.id)
    writePhoto(photos,albums,{...photo,thumb})
  })
}
export function patchPhoto(id,changes){
  return transact(stores,'readwrite',(photos,_,albums)=>{
    photos.get(id).onsuccess=e=>{
      const current=e.target.result
      if(!current || current.expires<=Date.now()) return
      writePhoto(photos,albums,{...current,...changes})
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
      const expired=new Set(e.target.result.filter(a=>a.expires<=now).map(a=>a.id))
      for(const p of all.result){
        if(p.expires>now && !expired.has(p.album?.id)) live.push({...p,thumb:new Blob([p.thumb],{type:'image/jpeg'})})
        else{
          remove(photos,originals,p.id)
          expiredAlbums.add(p.album?.id)
        }
      }
      const used=new Set(live.map(p=>p.album?.id))
      const groups=e.target.result.filter(a=>{
        // Les anciens albums sans échéance gardent leurs dates individuelles.
        if(a.expires ? a.expires>now : used.has(a.id) || (!expiredAlbums.has(a.id) && a.created+30*day>now)) return true
        albums.delete(a.id)
        return false
      })
      done({live,groups})
    }
  })
}
