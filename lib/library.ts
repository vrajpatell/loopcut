export type Entry={id:string;name:string;blob:Blob;format:string;date:number;favorite:boolean;pack:string};
let db:Promise<IDBDatabase>|undefined;
function database(){
 db??=new Promise<IDBDatabase>((resolve,reject)=>{
  const open=indexedDB.open('loopcut-library-v2',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('stickers',{keyPath:'id'});
  open.onsuccess=()=>resolve(open.result);open.onerror=()=>{db=undefined;reject(open.error)};
 });return db;
}
async function perform<T>(mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>){
 const databaseRef=await database();
 return new Promise<T>((resolve,reject)=>{const tx=databaseRef.transaction('stickers',mode),req=run(tx.objectStore('stickers'));
 tx.oncomplete=()=>resolve(req.result);tx.onerror=tx.onabort=()=>reject(tx.error||req.error);});
}
type StoredEntry=Omit<Entry,'blob'>&{blob:Blob|ArrayBuffer};
export async function entries():Promise<Entry[]>{
 const rows=await perform<StoredEntry[]>('readonly',s=>s.getAll());
 return rows.map(row=>({...row,blob:row.blob instanceof Blob?row.blob:new Blob([row.blob],{type:'image/webp'})}));
}
export async function update(v:Entry){const data=await v.blob.arrayBuffer();return perform('readwrite',s=>s.put({...v,blob:data}));}
export const remove=(id:string)=>perform('readwrite',s=>s.delete(id));
export async function saveSticker(name:string,blob:Blob,format:string){
 const data=await blob.arrayBuffer();
 const bytes=await crypto.subtle.digest('SHA-256',data);
 const id=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
 try{await perform('readwrite',s=>s.add({id,name,blob:data,format,date:Date.now(),favorite:false,pack:''}));return 'Saved on this device.';}
 catch(e){if(e instanceof DOMException&&e.name==='ConstraintError')return 'Already in your library.';throw e;}
}
