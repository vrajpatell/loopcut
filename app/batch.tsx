'use client';
import {useEffect,useRef,useState} from 'react';
import {engine} from '../lib/media-engine';
import {editedMedia,type Edits} from '../lib/editor';
export function Batch({options}:{options:Edits}){
 const [files,choose]=useState<File[]>([]),[message,set]=useState(''),[running,busy]=useState(false),[url,ready]=useState('');
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>{controller.current?.abort()},[]);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 async function run(){
  if(controller.current||!files.length)return;
  const abort=new AbortController();controller.current=abort;busy(true);ready('');
  try{
   const {zipSync,strToU8}=await import('fflate'),e=await engine(),contents:Record<string,Uint8Array>={},manifest=[];
   const hashes=new Set<string>();
   for(const [i,file] of files.entries()){
    abort.signal.throwIfAborted();set('Opening '+(i+1)+' of '+files.length);
    const src=await e.openMedia(file);
    const model=editedMedia(src,options,0,Math.min(src.duration,10*options.speed),abort.signal);
    try{
     const blob=await e.exportSticker(model,0,model.duration,'fit',(label,n)=>{abort.signal.throwIfAborted();set((i+1)+'/'+files.length+' · '+label+(n===undefined?'':' '+n+'%'))},512,0,512,512,true);
     const bytes=new Uint8Array(await blob.arrayBuffer()),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
     if(!hashes.has(hash)){hashes.add(hash);const path=(i+1)+'.webp';contents[path]=bytes;manifest.push({file:path,name:file.name,animated:model.animated});}
    }finally{model.close();src.close()}
   }
   abort.signal.throwIfAborted();contents['stickers.json']=strToU8(JSON.stringify(manifest,null,2));
   ready(URL.createObjectURL(new Blob([new Uint8Array(zipSync(contents,{level:0})).buffer],{type:'application/zip'})));set(manifest.length+' distinct stickers ready.');choose([]);
  }catch(e){set(abort.signal.aborted?'Batch cancelled.':e instanceof Error?e.message:'Batch failed.')}
  finally{controller.current=null;busy(false)}
 }
 return <details className="batch" onToggle={e=>{if(!e.currentTarget.open){controller.current?.abort();choose([]);ready('');set('')}}}><summary>Convert multiple files</summary>
 <p>Uses the current editor settings and the first 10 output seconds of each file.</p><input aria-label="Batch files" disabled={running} type="file" multiple accept="video/*,image/gif,image/png,image/jpeg" onChange={e=>{const f=Array.from(e.target.files||[]);e.target.value='';ready('');if(f.length>12||f.reduce((s,v)=>s+v.size,0)>96*1024*1024){choose([]);set('Choose up to 12 files totaling 96 MB.');return}choose(f);set('')}}/>
 {running?<button onClick={()=>controller.current?.abort()}>Cancel batch</button>:files.length>0&&<button onClick={run}>Convert {files.length} files</button>}
 <p role="status">{message}</p>{url&&<a download="loopcut-batch.zip" href={url}>Download batch ZIP</a>}</details>;
}
