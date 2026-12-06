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
