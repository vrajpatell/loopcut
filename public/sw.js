// LoopCut service worker: installable app shell, offline reuse of the editor
// and models, and the Web Share Target that receives media from other apps.
// Shared files are kept in Cache Storage on this device and never uploaded.
const VERSION='v1';
const STATIC=`loopcut-static-${VERSION}`,PAGES=`loopcut-pages-${VERSION}`,SHARE='loopcut-share-v1';
const SHARED_MEDIA='/__shared-media';
const KEEP=new Set([STATIC,PAGES,SHARE]);
const ASSET=/^\/(?:_next\/static|person-model|vendor|art|pack|fonts|icons)\/|^\/(?:media\.js|validate\.mjs|favicon\.svg)$/;

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(PAGES).then(cache=>cache.add('/')).catch(()=>{}).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('loopcut-')&&!KEEP.has(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

function findSharedLink(...fields){
 for(const field of fields){
  if(typeof field!=='string')continue;
  const match=field.match(/https?:\/\/[^\s<>"']+/i);
  if(!match)continue;
  const link=match[0].replace(/[),.!?;:]+$/,'');
  try{const u=new URL(link);if(u.protocol==='https:'||u.protocol==='http:')return u.href}catch{}
 }
 return null;
}
const go=path=>Response.redirect(new URL(path,self.location.origin).href,303);

async function receiveShare(request){
 try{
  const data=await request.formData();
  const file=data.getAll('media').find(f=>typeof f==='object'&&f&&f.size>0);
  if(file){
   const cache=await caches.open(SHARE);
   await cache.put(SHARED_MEDIA,new Response(file,{headers:{'content-type':file.type||'application/octet-stream','x-file-name':encodeURIComponent(file.name||'Shared media')}}));
   return go('/?shared=file');
  }
  const link=findSharedLink(data.get('url'),data.get('text'),data.get('title'));
  return go(link?'/?shared=link&url='+encodeURIComponent(link):'/?shared=empty');
 }catch{return go('/?shared=error');}
}

async function networkFirst(request){
 const cache=await caches.open(PAGES),path=new URL(request.url).pathname;
 try{
  const response=await fetch(request);
  // Key pages by path so one-off query strings (shares, links) do not pile up.
  if(response.ok&&response.type==='basic')cache.put(path,response.clone()).catch(()=>{});
  return response;
 }catch(error){
  const cached=await cache.match(path)||await cache.match('/');
  if(cached)return cached;
  throw error;
 }
}

async function staleWhileRevalidate(event){
 const cache=await caches.open(STATIC),request=event.request;
 const cached=await cache.match(request);
 const update=fetch(request).then(response=>{if(response.ok&&response.type==='basic')cache.put(request,response.clone()).catch(()=>{});return response;});
 if(cached){event.waitUntil(update.catch(()=>{}));return cached;}
 return update;
}

async function cacheFirst(request){
 const cache=await caches.open(STATIC);
 const cached=await cache.match(request);
 if(cached)return cached;
 const response=await fetch(request);
 if(response.ok&&response.type==='basic')cache.put(request,response.clone()).catch(()=>{});
 return response;
}

self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(request.method==='POST'&&url.pathname==='/share-target'){event.respondWith(receiveShare(request));return;}
 if(request.method!=='GET'||request.headers.has('range'))return;
 if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/s/')||url.pathname===SHARED_MEDIA)return;
 if(request.mode==='navigate'){event.respondWith(networkFirst(request));return;}
 if(url.pathname.startsWith('/_next/static/')){event.respondWith(cacheFirst(request));return;}
 if(ASSET.test(url.pathname))event.respondWith(staleWhileRevalidate(event));
});
