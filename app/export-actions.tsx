'use client';
import {useEffect,useState} from 'react';
import {saveSticker} from '../lib/library';
export function ExportActions({blob,url,name,format}:{blob:Blob;url:string;name:string;format:string}){
 const [share,setShare]=useState(false),[copy,setCopy]=useState(false),[png,setPng]=useState(false),[message,setMessage]=useState('');
 const filename=(name.replace(/\.[^.]+$/,'').replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,70)||'LoopCut')+'.webp';
 const file=()=>new File([blob],filename,{type:'image/webp'});
 useEffect(()=>{
  queueMicrotask(()=>{setShare(Boolean(navigator.canShare?.({files:[new File([blob],filename,{type:'image/webp'})]})));
  setCopy(Boolean(navigator.clipboard?.write&&window.ClipboardItem?.supports?.('image/webp')));
  setPng(Boolean(navigator.clipboard?.write&&window.ClipboardItem?.supports?.('image/png')));});
 },[blob,filename]);
 async function act(kind:string){
  try{
   if(kind==='share'){await navigator.share({files:[file()]});setMessage('Share sheet closed.');}
   if(kind==='save'){setMessage(await saveSticker(name,blob,format));}
   if(kind==='webp'){await navigator.clipboard.write([new ClipboardItem({'image/webp':blob})]);setMessage('WebP file copied.');}
   if(kind==='png'){
    const render=async()=>{const image=new Image();image.src=url;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d')!.drawImage(image,0,0);return new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed.')),'image/png'))};
    await navigator.clipboard.write([new ClipboardItem({'image/png':render()})]);setMessage('One still image copied.');
   }
  }catch(e){setMessage(e instanceof Error&&e.name==='AbortError'?'Cancelled.':'This action was unavailable. You can download the WebP.');}
 }
 return <><div className="result-art"><img src={url} alt={name}/></div><p>{format} · {(blob.size/1000).toFixed(1)} KB</p>
 <a className="primary lime" download={filename} href={url}>Download sticker</a>
 <div className="edit-actions">{share&&<button onClick={()=>act('share')}>Share file</button>}{copy&&<button onClick={()=>act('webp')}>Copy WebP file</button>}{png&&<button onClick={()=>act('png')}>Copy static image</button>}<button onClick={()=>act('save')}>Save to my library</button></div>
 <p role="status">{message}</p><details><summary>Using this in WhatsApp</summary><p>On iPhone or Android, open a chat and tap the sticker icon → Create. Choose a supported photo or clip from your device if your version offers it. Sharing a WebP opens the system share sheet. WhatsApp decides how to send the file.</p></details></>;
}
