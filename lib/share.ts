// Share-target helpers. Apps such as X share a post as text ("Look at this
// https://x.com/…"), so the link may arrive in the url, text or title field.
// public/sw.js keeps an equivalent copy because service workers cannot import it.
export const shareCache='loopcut-share-v1';
export const sharedMediaKey='/__shared-media';
export function findSharedLink(...fields:unknown[]):string|null{
 for(const field of fields){
  if(typeof field!=='string')continue;
  const match=field.match(/https?:\/\/[^\s<>"']+/i);
  if(!match)continue;
  const link=match[0].replace(/[),.!?;:]+$/,'');
  try{const u=new URL(link);if(u.protocol==='https:'||u.protocol==='http:')return u.href}catch{}
 }
 return null;
}

// Relative Location keeps the browser on the host it used. request.url can name
// an internal host behind proxies or custom domains.
export const relativeRedirect=(path:string)=>new Response(null,{status:303,headers:{Location:path,'Cache-Control':'no-store'}});

// Server fallback for share-target POSTs that arrive before the service worker
// is active. Reads small text-only shares and never stores or forwards files.
export async function shareFallback(request:Request){
 let target='/?shared=retry';
 const size=Number(request.headers.get('content-length')||0);
 if(size>0&&size<=65536){
  try{const data=await request.formData();const link=findSharedLink(data.get('url'),data.get('text'),data.get('title'));if(link)target='/?shared=link&url='+encodeURIComponent(link);}catch{}
 }
 return relativeRedirect(target);
}
