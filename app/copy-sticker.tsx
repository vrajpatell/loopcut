'use client';
import {useEffect,useState} from 'react';
import {engine} from '../lib/media-engine';

function gifDataUrl(blob:Blob):Promise<string>{
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result));
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
}

export function CopySticker({source,name}:{source:Blob|string;name:string}){
 const [gif,setGif]=useState<{blob:Blob;url:string}>();
 const [status,setStatus]=useState('preparing');
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  async function prepare(){
   setGif(undefined);
   setStatus('preparing');
   let original=source;
   if(typeof original==='string'){
    const response=await fetch(original,{signal:controller.signal});
    if(!response.ok)throw Error('Sticker unavailable');
    original=await response.blob();
   }
   const blob=await (await engine()).clipboardGif(original,controller.signal);
   const url=await gifDataUrl(blob);
   if(controller.signal.aborted)return;
   setGif({blob,url});
   setStatus(typeof ClipboardItem!=='undefined' && ClipboardItem.supports?.('image/gif') && navigator.clipboard?.write?'ready':'manual');
  }
  prepare().catch(()=>{if(!controller.signal.aborted)setStatus('error')});
  return ()=>controller.abort();
 },[source,attempt]);
 async function copy(){
  if(!gif)return;
  try{
   await navigator.clipboard.write([new ClipboardItem({'image/gif':gif.blob})]);
   setStatus('copied');
  }catch{setStatus('manual')}
 }
 if(!gif)return status==='error'?<button onClick={()=>setAttempt(n=>n+1)}>Couldn’t load sticker. Retry</button>:<p role="status">Preparing sticker…</p>;
 return <div><div className="result-art"><img src={gif.url} alt={name} style={{WebkitTouchCallout:'default',pointerEvents:'auto'} as React.CSSProperties}/></div>
 {status!=='manual'&&<button className="primary lime" onClick={copy}>{status==='copied'?'Copied':'Copy sticker'}</button>}
 <p aria-live="polite">{status==='manual'?'Press and hold the sticker (or right-click), choose Copy Image or Copy, then paste it in your chat.':'Copy the sticker and paste it in your chat.'}</p></div>;
}
