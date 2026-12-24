import * as db from './db.js'
import {icon} from './icons.js'
import {archive} from './zip.js'

const $=s=>document.querySelector(s)
const dialog=$('dialog'), grid=$('#grid'), bar=$('#bar'), query=$('#query')
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const days=n=>n<1?Math.round(n*24)+' h':n===1?'1 jour':n+' jours'
const count=n=>n+' photo'+(n>1?'s':'')
const date=t=>new Date(t).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const uid=()=>crypto.randomUUID()
const button=(id,symbol,label,style='circle')=>`<button id="${id}" class="${style}" aria-label="${label}" title="${label}">${icon(symbol)}${style==='circle'?'':label}</button>`
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))

let searchStarted=false
let photos=[], albums=[], group=null, tab='photos', duration=3, order=0
let urls=[],timer,toastTimer,dispose,activeId,toastId
const album=()=>albums.find(a=>a.id===group)
const members=id=>photos.filter(p=>p.album?.id===id)
const channel='BroadcastChannel' in window ? new BroadcastChannel('lumos'):null
function remaining(p){
  const ms=p.expires-Date.now()
  if(ms>db.day) return days(Math.ceil(ms/db.day))
  if(ms>3600000) return Math.ceil(ms/3600000)+' h'
  return Math.max(1,Math.ceil(ms/60000))+' min'
}
function render(){
  urls.forEach(url=>URL.revokeObjectURL(url))
  urls=[]
  $('#duration').innerHTML=icon('timer')+(album()?.expires?'Album · jusqu’au '+date(album().expires):'Conserver '+days(duration))+icon('down')
  for(const id of ['photos','albums']) $('#'+id).setAttribute('aria-pressed',String(tab===id))
  const inAlbums=tab==='albums'&&!group
  const byTime=(a,b)=>order===2?a.expires-b.expires:order===1?a.created-b.created:b.created-a.created
  photos.sort(byTime)
  bar.innerHTML=''
  if(group){
    bar.innerHTML=button('back','back','Tous les albums')+'<h2>'+escapeHTML(album().name)+'</h2>'+button('export','download','Exporter les originaux')+button('manage','more','Gérer cet album')
    $('#back').onclick=()=>navigate('albums')
    $('#export').disabled=!members(group).length
    $('#export').onclick=()=>protect(exportAlbum)
    $('#manage').onclick=manage
  }else if(inAlbums){
    bar.innerHTML=button('new','plus','Créer un album','pill')
    $('#new').onclick=()=>createAlbum()
  }
  grid.replaceChildren()
  const terms=normalize(query.value.trim()).split(/\s+/)
  const matches=s=>terms.every(term=>normalize(s).includes(term))
  const items=inAlbums?albums.map(a=>{
    const list=members(a.id)
    return {...a,cover:list[0],length:list.length,expires:a.expires??Math.min(...list.map(p=>p.expires))}
  }).sort(byTime):group?members(group):photos
  $('#sort').hidden=items.length<2
  for(const item of items){
    const p=inAlbums?item.cover:item
    if(!matches(inAlbums?item.name:[p.title,p.place,p.note,p.name,p.album?.name,date(p.created)].join(' '))) continue
    const card=document.createElement('button')
    card.className='card'
    if(p){
      const url=URL.createObjectURL(p.thumb)
      urls.push(url)
      card.innerHTML=`<img loading="lazy" src="${url}" alt="">`
    }else card.innerHTML='<div class="cover">'+icon('album')+'</div>'
    if(inAlbums){
      card.innerHTML+='<b>'+escapeHTML(item.name)+'</b><small>'+count(item.length)+(item.expires<Infinity?' · '+date(item.expires):'')+'</small>'
      card.onclick=()=>navigate('albums',item.id)
    }else{
      card.innerHTML+='<b>'+escapeHTML(p.title||date(p.created))+'</b>'+
        (p.place?'<span>'+escapeHTML(p.place)+'</span>':'')+
        '<small>'+icon('timer')+`<span data-remaining="${p.expires}">Encore ${remaining(p)}</span></small>`
      card.onclick=()=>detail(p.id)
    }
    grid.append(card)
  }
  if(!grid.children.length){
    const [title,info]=query.value.trim()?['Aucun résultat','Essaie un autre mot-clé.']:
      inAlbums?['Aucun album','Crée un album pour regrouper plusieurs photos.']:
      group?['Cet album est vide','Les photos prises ou importées ici seront ajoutées à cet album.']:
      ['Aucun rappel','Photographie un casier, ta place de parking ou l’état de ta location.']
    grid.innerHTML=`<section class="empty"><img src="empty.svg" alt=""><div class="empty-title"><h2>${title}</h2>
      <button id="help" class="circle" aria-label="À quoi sert Lumos ?" aria-haspopup="dialog">?</button></div><p>${info}</p></section>`
    $('#help').onclick=help
  }
}
function navigate(view,id=null){
  tab=view
  group=id
  query.value='';searchStarted=false
  $('nav').classList.remove('searching')
  render()
}
async function refresh(broadcast=false){
  const {live,groups}=await db.snapshot()
  photos=live
  albums=groups
  if(group&&!album()) group=null
  if(activeId&&!photos.some(p=>p.id===activeId)) close()
  if(toastId&&!photos.some(p=>p.id===toastId)) $('#toast').hidden=true
  render()
  if(broadcast) channel?.postMessage('refresh')
  clearTimeout(timer)
  scheduleCleanup()
}
function scheduleCleanup(){
  const next=[...photos,...albums].reduce((time,p)=>Math.min(time,p.expires??Infinity),Infinity)
  timer=setTimeout(()=>{
    if(next<=Date.now() || albums.some(a=>!a.expires&&a.created+30*db.day<=Date.now()&&!members(a.id).length)){
      refresh().catch(failure)
    }else{
      // Ne pas reconstruire la grille ni interrompre la navigation au clavier.
      grid.querySelectorAll('[data-remaining]').forEach(el=>{
        el.textContent='Encore '+remaining({expires:Number(el.dataset.remaining)})
      })
      scheduleCleanup()
    }
  },Math.max(1,Math.min(60000,next-Date.now())))
}
function toast(message,id){
  clearTimeout(toastTimer)
  toastId=id
  const el=$('#toast')
  el.hidden=false
  el.textContent=message
  if(id){
    const edit=document.createElement('button')
    edit.textContent='Préciser'
    edit.onclick=()=>detail(id)
    el.append(edit)
  }
  toastTimer=setTimeout(()=>el.hidden=true,5500)
}
function failure(err){
  console.error(err?.name)
  const message=err?.name==='QuotaExceededError'?'Stockage plein. Libère de la place puis réessaie.':'Opération impossible. Vérifie le stockage local et réessaie.'
  if(dialog.open){
    $('#error').hidden=false
    $('#error').textContent=message
  }else toast(message)
}
function close(){
  dispose?.()
  dispose=null
  activeId=null
  dialog.close()
  dialog.replaceChildren()
}
function sheet(title,content,full=false,id=null){
  close()
  $('#toast').hidden=true
  activeId=id
  dialog.className=full?'zoom':''
  dialog.innerHTML=`<div class="row"><h2 id="heading">${escapeHTML(title)}</h2>${button('close','close','Fermer')}</div><p id="error" class="danger" role="alert" hidden></p><div id="panel">${content}</div>`
  $('#close').onclick=close
  dialog.showModal()
  dialog.scrollTop=0
}
dialog.oncancel=e=>{e.preventDefault();$('#close').click()}
dialog.onclick=e=>{if(e.target===dialog && e.clientY<dialog.getBoundingClientRect().top) close()}
function durationOptions(n){
  const values=[1/24,3/24,6/24,12/24,...Array.from({length:30},(_,i)=>i+1)]
  return values.map(value=>`<option value="${value}" ${n===value?'selected':''}>${days(value)}</option>`).join('')
}
const version=$('meta[name="lumos-version"]').content
const privacyText='Tes photos et tes notes sont stockées localement dans ce navigateur, sur cet appareil. Lumos ne les envoie à aucun serveur et ne les synchronise pas. Elles ne sont donc pas disponibles sur tes autres appareils.'
function help(){
  track('help_open')
  sheet('À quoi sert Lumos ?',`<p>Tu prends parfois une photo juste pour retenir une information ? Lumos la garde quelques heures ou quelques jours, puis l’efface automatiquement.</p>
    <ul class="uses">
      <li><img src="parking.svg" alt="">Retrouver ta voiture au parking</li>
      <li><img src="keys.svg" alt="">Retenir ton numéro de casier</li>
      <li><img src="hills.jpg" alt="">Faire l’état des lieux d’un logement ou d’une voiture de location</li>
    </ul>
    <p>Par défaut, un rappel s’efface après 3 jours, sans notification. Pour garder une série de photos jusqu’à 30 jours, regroupe-les dans un album.</p>
    <div class="local"><h3>${icon('lock')} Sur cet appareil uniquement</h3><p>${privacyText}</p></div>
    <button class="dark" id="ok">Compris</button>`)
  $('#ok').onclick=close
}
const android=/Android/i.test(navigator.userAgent)
function installationGuide(){
  track('install_guide')
  const steps=android
    ? `<li>Dans Chrome, ouvre le menu <strong>⋮</strong>.</li>
       <li>Choisis <strong>Ajouter à l’écran d’accueil</strong>.</li>
       <li>Confirme avec <strong>Installer</strong> ou <strong>Ajouter</strong>.</li>`
    : `<li>Dans Safari, touche <strong>Partager</strong>. Selon la disposition, ouvre d’abord le menu <strong>…</strong>.</li>
       <li>Choisis <strong>Sur l’écran d’accueil</strong>.</li>
       <li>Active <strong>Ouvrir comme app web</strong> si proposé, puis touche <strong>Ajouter</strong>.</li>`
  sheet('Lumos sur ton écran d’accueil',`
    <ol class="steps">${steps}</ol>
    <div class="local"><h3>${icon('lock')} Avant ta première photo</h3>
    <p>Ouvre Lumos depuis sa nouvelle icône avec une connexion internet. L’app peut avoir son propre stockage. Les photos prises dans le navigateur peuvent rester uniquement dans celui-ci.</p></div>
    <button class="dark" id="ok">Compris</button>`)
  $('#ok').onclick=close
}
function offerInstallation(){
  if(window.top!==window || navigator.standalone || !matchMedia('(display-mode: browser)').matches) return
  if(!/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) && !matchMedia('(pointer: coarse) and (max-width: 740px)').matches) return
  const card=$('#install')
  card.hidden=false
  function dismiss(event){
    if(event.type==='click' && !event.target.closest('button,input')) return
    card.hidden=true
    document.removeEventListener('click',dismiss,true)
    window.removeEventListener('appinstalled',dismiss)
  }
  $('#install-guide').onclick=installationGuide
  document.addEventListener('click',dismiss,true)
  window.addEventListener('appinstalled',dismiss)
}
function settings(brief=false){
  sheet(brief?'Durée par défaut':'Réglages',`<label>Conservation des photos hors album<select id="default">${durationOptions(duration)}</select></label>
  <p>La durée commence à l’ajout. Lumos supprime les photos expirées pendant l’utilisation ou à la prochaine ouverture.</p>
  ${brief?'':`<div class="version-row"><strong>Version ${escapeHTML(version)}</strong>
  <button class="pill" id="force-update">Forcer la mise à jour</button></div>
  <small id="update-status" role="status" hidden></small>
  <h3>Confidentialité</h3>
  <p>${privacyText}</p>
  <p>Effacer les données du site, quitter la navigation privée ou manquer d’espace peut entraîner leur perte.</p>
  <p>Exporte les originaux importants. Les copies exportées et les photos de ta galerie restent intactes.</p>
  <h3>Mesure d’audience</h3>
  <p>En ligne, GoatCounter compte les visites et les actions liées aux photos, aux albums, à la recherche, aux durées et aux guides. Seul le type d’action est transmis, sans photo, nom d’album, mot recherché ni autre saisie. La connexion communique aussi ton adresse IP et des informations techniques sur ton navigateur.</p>
  <button class="pill" id="install-info" aria-haspopup="dialog">Ajouter à l’écran d’accueil</button>
  <small id="offline"></small>`}<button class="dark" id="ok">Terminé</button>`)
  if(!brief){
    $('#install-info').onclick=installationGuide
    $('#force-update').onclick=forceUpdate
    const about=document.createElement('button')
    about.id='about'
    about.className='pill'
    about.textContent='À quoi sert Lumos ?'
    about.onclick=help
    $('#panel').prepend(about)
    $('#offline').textContent=navigator.serviceWorker?.controller?'Application disponible hors connexion.':'Connexion nécessaire pour finaliser l’installation hors ligne.'
  }
  $('#default').onchange=async e=>{
    const n=Number(e.target.value)
    await db.put('preferences','days',n)
    if(duration!==n) track('retention_changed')
    duration=n
    channel?.postMessage('refresh')
    render()
  }
  $('#ok').onclick=close
}
function createAlbum(callback,cancel){
  sheet('Créer un album',`<label>Nom de l’album<input id="name" maxlength="80" placeholder="Ex. Départ du gîte"></label>
  <label>Conserver l’album pendant<select id="albumDays">${durationOptions(duration)}</select></label>
  <small>Les photos expireront avec l’album, même si tu les ajoutes plus tard.</small>
  <button id="create" class="dark" disabled>Créer</button>`)
  if(cancel) $('#close').onclick=cancel
  const field=$('#name')
  field.focus()
  field.oninput=()=>$('#create').disabled=!field.value.trim()
  field.onkeydown=e=>{if(e.key==='Enter') $('#create').click()}
  $('#create').onclick=async e=>{
    e.currentTarget.disabled=true
    const a={id:uid(),name:field.value.trim(),created:Date.now()}
    a.expires=a.created+Number($('#albumDays').value)*db.day
    await db.put('albums',a.id,a)
    track('album_created')
    await refresh(true)
    close()
    if(callback) callback(a)
    else navigate('albums',a.id)
  }
}
function confirmDelete(item,isAlbum=false){
  sheet(isAlbum?'Supprimer l’album ?':'Supprimer ce rappel ?',`<p>${isAlbum?'L’album et toutes ses photos seront supprimés.':'La photo et ses informations seront supprimées.'} Cette action est définitive.</p>
  <button class="pill danger" id="yes">Supprimer définitivement</button><button class="dark" id="no">Annuler</button>`,false,isAlbum?null:item.id)
  $('#no').onclick=()=>isAlbum?close():detail(item.id)
  $('#yes').onclick=async()=>{
    await db.deleteItem(item.id,isAlbum)
    if(!isAlbum) track('photo_deleted')
    close()
    await refresh(true)
  }
}
function manage(){
  const a=album()
  sheet(a.name,`<label>Durée depuis la création de l’album<select id="albumDays">${durationOptions(a.expires?(a.expires-a.created)/db.day:duration)}</select></label>
  <p id="deadline"></p>
  <button class="dark" id="apply">Enregistrer</button>
  ${button('remove','trash','Supprimer l’album','pill danger')}`)
  const select=$('#albumDays')
  const expiry=()=>a.created+Number(select.value)*db.day
  for(const opt of select.options) opt.disabled=a.created+Number(opt.value)*db.day<=Date.now()
  if(select.selectedOptions[0].disabled) select.value='30'
  const update=()=>{
    $('#deadline').textContent=expiry()<=Date.now()?'La limite de 30 jours est atteinte.':
      'L’album et ses photos seront supprimés le '+date(expiry())+'. Chaque photo reste limitée à 30 jours depuis son ajout.'
    $('#apply').disabled=expiry()<=Date.now()
  }
  select.onchange=update
  update()
  $('#apply').onclick=async()=>{
    const next=expiry()
    await db.changeAlbumExpiry(a.id,next)
    if(next!==a.expires) track('retention_changed')
    close()
    await refresh(true)
  }
  $('#remove').onclick=()=>confirmDelete(a,true)
}
function download(file,name){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download=name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
async function original(p){
  const file=await db.read('originals',p.id)
  if(!file||p.expires<=Date.now()) throw Error('expired')
  return new Blob([file.bytes],{type:file.type})
}
async function exportAlbum(){
  const a=album(),list=members(a.id)
  toast('Préparation des originaux…')
  try{
    const zip=await archive(list,original)
    if(list.some(p=>p.expires<=Date.now())) throw Error()
    download(zip,a.name+'.zip')
    toast('Archive ZIP prête')
  }catch{toast('Export impossible. Télécharge les photos séparément.')}
}
async function zoom(p,draft){
  const file=await original(p)
  sheet(p.title||date(p.created),'<img alt="Photo en grand"><button class="circle" id="return" aria-label="Retour">'+icon('back')+'</button>',true,p.id)
  const url=URL.createObjectURL(file)
  dispose=()=>URL.revokeObjectURL(url)
  $('#panel img').src=url
  $('#return').onclick=$('#close').onclick=()=>detail(p.id,draft)
}
function detail(id,draft){
  const p=photos.find(item=>item.id===id)
  if(!p||p.expires<=Date.now()) return refresh()
  const data=draft||p
  sheet('Rappel',`<button id="zoom" aria-label="Agrandir la photo"><img class="preview" alt=""></button>
  <div class="row"><small class="grow">Ajouté le ${date(p.created)}</small>${button('download','download','Exporter l’original')}${button('delete','trash','Supprimer')}</div>
  <label>Objet ou titre<input id="title" maxlength="120" placeholder="Ex. Clés de secours"></label>
  <label>Emplacement<input id="place" maxlength="200" placeholder="Ex. Tiroir du bureau"></label>
  <label>Note<textarea rows="2" id="note" maxlength="4000"></textarea></label>
  <label>Album<select id="group"><option value="">Sans album</option>${albums.map(a=>`<option value="${a.id}">${escapeHTML(a.name)}</option>`).join('')}<option value="new">+ Créer un album</option></select></label>
  <label>Durée depuis l’ajout<select id="days">${durationOptions(data.album?.expires?duration:(data.expires-p.created)/db.day)}</select></label>
  <small id="expires"></small><button class="dark" id="save">Enregistrer</button>`,false,id)
  const url=URL.createObjectURL(p.thumb)
  dispose=()=>URL.revokeObjectURL(url)
  $('.preview').src=url
  for(const k of ['title','place','note']) $('#'+k).value=data[k]
  $('#group').value=data.album?.id||''
  const edits=()=>({
    title:$('#title').value.trim(),place:$('#place').value.trim(),note:$('#note').value.trim(),
    album:albums.find(a=>a.id===$('#group').value)||null,
    expires:p.created+Number($('#days').value)*db.day
  })
  $('#group').onchange=()=>{
    if($('#group').value==='new'){
      const draft=edits()
      createAlbum(a=>detail(id,{...draft,album:a}),()=>detail(id,{...draft,album:data.album}))
    }else update()
  }
  const update=()=>{
    const draft=edits()
    const t=db.deadline({...p,expires:draft.expires},draft.album)
    $('#days').parentElement.hidden=!!draft.album?.expires
    $('#expires').textContent=t<=Date.now()?'Choisis une durée plus longue.':(draft.album?.expires?(t<draft.album.expires?'Limite de 30 jours le ':'Suppression avec l’album le '):'Suppression le ')+date(t)
    $('#save').disabled=t<=Date.now()
  }
  $('#days').onchange=update
  update()
  $('#zoom').onclick=()=>zoom(p,edits())
  $('#delete').onclick=()=>confirmDelete(p)
  $('#download').onclick=async()=>{
    download(await original(p),p.name)
    track('photo_export')
  }
  $('#save').onclick=async()=>{
    const changes=edits()
    if(db.deadline({...p,...changes},changes.album)<=Date.now()) return update()
    await db.patchPhoto(id,changes)
    if(!changes.album?.expires && changes.expires!==p.expires) track('retention_changed')
    close()
    await refresh(true)
  }
}

function jpeg(canvas,quality){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/jpeg',quality))
}
async function thumbnail(file){
  const img=new Image(),url=URL.createObjectURL(file)
  try{
    img.src=url
    await img.decode()
    const canvas=document.createElement('canvas')
    const ratio=Math.min(1,720/Math.max(img.naturalWidth,img.naturalHeight))
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
    canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    return await jpeg(canvas,.83)
  }finally{URL.revokeObjectURL(url)}
}
async function add(files,target,retention,source='camera'){
  if(!files.length) return
  if(files.length>1) toast('Import de '+count(files.length)+'…')
  const saved=[]
  let full=false
  for(const file of files){
    try{
      if(file.type==='image/svg+xml') throw Error()
      const thumb=await thumbnail(file)
      const created=Date.now(),id=uid()
      await db.savePhoto({id,created,expires:created+retention*db.day,thumb,name:file.name,
        title:'',place:'',note:'',album:target||null},file)
      saved.push(id)
    }catch(e){
      if(e.name==='QuotaExceededError'){full=true;break}
    }
  }
  await refresh(true)
  if(saved.length){
    track(source==='import'?'photo_import':'photo_saved')
    navigate(target?'albums':'photos',target?.id)
  }
  if(full) toast(saved.length+' sur '+files.length+' enregistrée(s). Stockage plein.')
  else if(saved.length!==files.length) toast(saved.length+' sur '+files.length+' enregistrée(s). Vérifie le format et l’espace disponible.')
  else toast(saved.length===1?'Photo enregistrée':count(saved.length)+' enregistrées',saved.length===1?saved[0]:null)
}
function fallback(){
  sheet('Appareil photo indisponible',`<p>Autorise la caméra dans les réglages du navigateur ou utilise le sélecteur système. Celui-ci peut aussi conserver une copie dans ta galerie.</p>${button('system','camera','Ouvrir le sélecteur','dark')}`)
  $('#system').onclick=()=>{close();$('#native').click()}
}
async function camera(facing='environment'){
  if(!navigator.mediaDevices?.getUserMedia) return fallback()
  sheet(album()?.name||'Prendre une photo',`<video autoplay muted playsinline></video>
    <div class="controls">${button('pick','image','Importer')}<button class="shutter" aria-label="Déclencher" disabled></button>${button('flip','flip','Changer de caméra')}</div>`,true)
  const video=$('video'),shutter=$('.shutter')
  let stream
  const stop=()=>stream?.getTracks().forEach(t=>t.stop())
  dispose=stop
  $('#pick').onclick=()=>{close();$('#files').click()}
  $('#flip').onclick=()=>camera(facing==='environment'?'user':'environment')
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:4096},height:{ideal:3072}},audio:false})
    if(!video.isConnected) return stop()
    video.srcObject=stream
    await video.play()
    shutter.disabled=false
  }catch{
    if(video.isConnected) fallback()
    return
  }
  shutter.onclick=()=>protect(async()=>{
    shutter.disabled=true
    const canvas=document.createElement('canvas')
    canvas.width=video.videoWidth
    canvas.height=video.videoHeight
    canvas.getContext('2d').drawImage(video,0,0)
    const target=album(),retention=duration
    const blob=await jpeg(canvas,.96)
    if(video.isConnected) close()
    await add([new File([blob],'Lumos-'+Date.now()+'.jpg',{type:'image/jpeg'})],target,retention)
  })
}

// Une mise à jour ne doit pas interrompre le sélecteur système ni une écriture.
let picker=null, operations=0
async function protect(task){
  operations++
  try{return await task()}
  finally{operations--}
}
function bind(){
  const nativeCamera=android || /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)
  $('#capture').onclick=()=>{
    track('camera_open')
    if(nativeCamera) $('#native').click()
    else camera()
  }
  $('#import').onclick=()=>$('#files').click()
  for(const input of [$('#files'),$('#native')]){
    input.onclick=()=>{picker={target:album(),retention:duration}}
    input.oncancel=()=>{picker=null}
    input.onchange=()=>{
      const files=[...input.files]
      const {target,retention}=picker||{target:album(),retention:duration}
      picker=null
      input.value=''
      protect(()=>add(files,target,retention,input.id==='files'?'import':'camera'))
    }
  }
  $('#photos').onclick=()=>navigate('photos')
  $('#albums').onclick=()=>navigate('albums')
  $('#privacy').onclick=()=>settings()
  $('#duration').onclick=()=>album()?manage():settings(true)
  $('#find').onclick=()=>{
    if($('nav').classList.toggle('searching')) query.focus()
    else{query.value='';searchStarted=false;render()}
  }
  query.oninput=()=>{
    if(query.value.trim() && !searchStarted) track('search')
    searchStarted=!!query.value.trim()
    render()
  }
  $('#sort').onclick=()=>{
    const names=['Plus récents','Plus anciens','Expiration proche']
    sheet('Trier par',names.map((name,i)=>`<button class="pill" data-order="${i}">${i===order?icon('check'):''}${name}</button>`).join(''))
    document.querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>{
      order=Number(b.dataset.order)
      close()
      render()
    })
  }
  const resume=async()=>{
    duration=await db.read('preferences','days')||3
    await refresh()
  }
  if(channel) channel.onmessage=resume
  window.onpageshow=resume
  document.onvisibilitychange=()=>{
    if(document.hidden){if($('video')) close()}
    else resume()
  }
}
// Le compteur est facultatif. Aucun accès réseau en développement ou hors ligne.
const events=new Set([
  'camera_open','photo_saved','photo_import','album_created','photo_deleted',
  'photo_export','search','retention_changed','install_guide','help_open'
])
let sendEvent
function track(name){
  if(navigator.onLine && events.has(name)) sendEvent?.(name)
}
function measurePageView(){
  if(location.origin!=='https://hrialan.github.io' || !navigator.onLine || window.top!==window) return
  // Queue only allowlisted event names while the script loads.
  const pending=[]
  sendEvent=name=>{if(pending.length<20) pending.push(name)}
  const script=document.createElement('script')
  script.onerror=()=>{sendEvent=null}
  script.async=true
  script.src='https://gc.zgo.at/count.v5.js'
  script.crossOrigin='anonymous'
  script.integrity='sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ'
  script.dataset.goatcounter='https://hrialan-lumos.goatcounter.com/count'
  script.dataset.goatcounterSettings=JSON.stringify({no_onload:true,no_events:true})
  script.onload=()=>{
    const counter=window.goatcounter
    if(!counter?.count) return
    // Liste explicite des champs. Exclut notamment URL, provenance et taille d’écran.
    const bot=counter.get_data().b
    counter.get_data=({path}={})=>events.has(path)
      ? {p:path,e:true,b:bot}
      : {p:'/lumos/',t:'Lumos',b:bot}
    sendEvent=path=>{
      try{counter.count({path})}catch{/* Blocked analytics must not interrupt Lumos. */}
    }
    if(navigator.onLine){
      sendEvent()
      pending.forEach(track)
    }
  }
  document.head.append(script)
}
window.onunhandledrejection=e=>failure(e.reason)
function waitForActivation(worker){
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>finish(false),30000)
    function finish(success){
      clearTimeout(timeout)
      worker.removeEventListener('statechange',check)
      if(success) resolve()
      else reject(new Error('Mise à jour non activée'))
    }
    function check(){
      if(worker.state==='activated') finish(true)
      else if(worker.state==='redundant') finish(false)
    }
    worker.addEventListener('statechange',check)
    check()
  })
}
async function forceUpdate(event){
  const button=event.currentTarget, status=$('#update-status')
  status.hidden=false
  if(!navigator.onLine || !navigator.serviceWorker){
    status.textContent='Mise à jour indisponible. Vérifie ta connexion internet.'
    return
  }
  if(picker || operations){
    status.textContent='Termine l’opération en cours avant de relancer la mise à jour.'
    return
  }
  button.disabled=true
  status.textContent='Téléchargement de Lumos… Tes rappels restent sur cet appareil.'
  try{
    // Une URL inédite contourne le cache HTTP du script et de ses ressources.
    const registration=await navigator.serviceWorker.register('./sw.js?refresh='+uid(),{updateViaCache:'none'})
    const worker=registration.installing || registration.waiting || registration.active
    await waitForActivation(worker)
    // Si la fiche a été quittée, le mécanisme automatique attendra un moment sûr.
    if(button.isConnected && !picker && !operations) location.reload()
  }catch{
    status.textContent='Mise à jour impossible. La version actuelle reste disponible. Réessaie plus tard.'
    button.disabled=false
  }
}
function enableUpdates(){
  const workers=navigator.serviceWorker
  let controller=workers.controller
  let pending=false, timer
  function scheduleReload(){
    if(!pending || document.hidden) return
    clearTimeout(timer)
    timer=setTimeout(()=>{
      if(document.hidden) return
      if(picker || operations || dialog.open || group || query.value ||
         document.activeElement===query || !$('#toast').hidden){
        scheduleReload()
        return
      }
      location.reload()
    },2000)
  }
  function checkController(){
    if(!workers.controller) return
    // La première installation prend le contrôle sans recharger la page.
    if(controller && controller!==workers.controller) pending=true
    controller=workers.controller
    scheduleReload()
  }
  workers.addEventListener('controllerchange',checkController)
  // Conserver l’URL active après une mise à jour forcée pour éviter une seconde installation.
  const workerURL=new URL('./sw.js',location.href)
  const activeURL=controller && new URL(controller.scriptURL)
  if(activeURL?.pathname===workerURL.pathname) workerURL.search=activeURL.search
  workers.register(workerURL.href,{updateViaCache:'none'}).then(registration=>{
    function check(){
      if(document.hidden) return
      checkController()
      if(navigator.onLine && !registration.installing){
        registration.update().catch(()=>{}) // Réessayer à la prochaine connexion.
      }
    }
    document.addEventListener('visibilitychange',check)
    window.addEventListener('online',check)
    window.addEventListener('pageshow',event=>{if(event.persisted) check()})
    for(const event of ['pointerdown','keydown','scroll']){
      document.addEventListener(event,scheduleReload,{passive:true})
    }
    setInterval(check,15*60*1000)
    if(controller) check()
  }).catch(()=>toast('Installation hors connexion impossible.'))
}
if('serviceWorker' in navigator) enableUpdates()
try{
  const firstVisit=await db.openDB()
  duration=await db.read('preferences','days')||3
  await refresh()
  bind()
  if(firstVisit) offerInstallation()
}catch{
  $('main').innerHTML='<h2>Stockage local indisponible</h2><p>Autorise les données du site puis recharge Lumos. Aucune photo ne peut être enregistrée pour le moment.</p>'
}

if(document.hidden){
  document.addEventListener('visibilitychange',function visible(){
    if(document.hidden) return
    document.removeEventListener('visibilitychange',visible)
    measurePageView()
  })
}else measurePageView()
