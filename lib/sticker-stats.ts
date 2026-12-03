// Keep pending export IDs across reloads. Each receipt has its own key so tabs
// never overwrite one another's pending exports. The service deduplicates IDs.
const prefix='loopcut-pending-';
export async function syncExport(id:string){
 const response=await fetch('/api/community/exports/'+id,{method:'POST'});
 if(!response.ok)throw Error('Counter temporarily unavailable');
 try{localStorage.removeItem(prefix+id)}catch{}
}
export function rememberExport(id:string){
 try{localStorage.setItem(prefix+id,'1')}catch{}
 return syncExport(id);
}
export async function flushExports(){
 let ids:string[]=[];try{ids=Object.keys(localStorage).filter(x=>x.startsWith(prefix));}catch{}
 for(const key of ids){try{await syncExport(key.slice(prefix.length))}catch{break}}
}
