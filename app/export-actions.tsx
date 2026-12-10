'use client';
import {useEffect,useMemo,useState} from 'react';
import {saveSticker} from '../lib/library';
import {engine} from '../lib/media-engine';
import {detectCaps,planSend,type SendPlan} from '../lib/send';
import {describeWebp} from '../public/validate.mjs';

export function ExportActions({blob,url,name,format}:{blob:Blob;url:string;name:string;format:string}){
 const [plan,setPlan]=useState<SendPlan|null>(null),[gif,setGif]=useState<{blob:Blob;url:string}|null>(null),[message,setMessage]=useState('');
 const filename=(name.replace(/\.[^.]+$/,'').replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,70)||'LoopCut')+'.webp';
 const file=useMemo(()=>new File([blob],filename,{type:'image/webp'}),[blob,filename]);
 useEffect(()=>{
  let live=true;
  (async()=>{
   let animated=/animated/i.test(format);
   try{animated=describeWebp(new Uint8Array(await blob.slice(0,64).arrayBuffer())).animated}catch{}
   if(live)setPlan(planSend(detectCaps(file),animated));
  })();
  return()=>{live=false};
 },[blob,file,format]);
 // Safari copies a GIF with all its frames on press-and-hold, so iPhone users see a GIF they can copy.
 useEffect(()=>{
  if(!plan?.holdGif&&plan?.primary!=='copy-gif')return;
  const controller=new AbortController();let made='';
  engine().then(e=>e.clipboardGif(blob,controller.signal)).then(g=>{made=URL.createObjectURL(g);setGif({blob:g,url:made})}).catch(()=>{});
  return()=>{controller.abort();if(made)URL.revokeObjectURL(made)};
 },[plan,blob]);
 async function stillPng(){
  const image=new Image();image.src=url;await image.decode();
  const c=Object.assign(document.createElement('canvas'),{width:image.naturalWidth,height:image.naturalHeight});
  c.getContext('2d')!.drawImage(image,0,0);
  return new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed.')),'image/png'));
 }
 async function act(kind:string){
  try{
   if(kind==='share'){await navigator.share({files:[file]});setMessage('Sent to the share menu.');}
   else if(kind==='copy-webp'){await navigator.clipboard.write([new ClipboardItem({'image/webp':blob})]);setMessage('Sticker copied. Paste it into your chat.');}
   else if(kind==='copy-gif'){
    if(!gif){setMessage('Press and hold the sticker, then tap Copy.');return;}
    await navigator.clipboard.write([new ClipboardItem({'image/gif':gif.blob})]);setMessage('Sticker copied. Paste it into your chat.');
   }
   else if(kind==='copy-png'){await navigator.clipboard.write([new ClipboardItem({'image/png':stillPng()})]);setMessage(plan?.primary==='copy-png'?'Sticker copied. Paste it into your chat.':'Still image copied. It will not move.');}
   else if(kind==='save'){setMessage(await saveSticker(name,blob,format));}
  }catch(e){
   if(e instanceof Error&&e.name==='AbortError'){setMessage('Cancelled.');return;}
   setMessage(kind==='copy-gif'?'Press and hold the sticker, then tap Copy.':'That did not work here. Download the sticker instead.');
  }
 }
 function drag(e:React.DragEvent<HTMLImageElement>){
  // Lets desktop browsers drop the real WebP file (with every frame) into chats or folders.
  e.dataTransfer.effectAllowed='copy';
  try{e.dataTransfer.setData('DownloadURL','image/webp:'+filename+':'+new URL(url,location.href).href)}catch{}
 }
 const shown=plan?.holdGif&&gif?gif.url:url;
 return <>
  <div className="result-art"><img src={shown} alt={name} draggable={plan?.draggable??true} onDragStart={drag}/></div>
  <p>{format} · {(blob.size/1000).toFixed(1)} KB</p>
  {plan&&(plan.primary==='drag'
   ?<a className="primary lime" download={filename} href={url}>{plan.label}</a>
   :<button className="primary lime" onClick={()=>act(plan.primary)}>{plan.label}</button>)}
  {plan&&<p className="send-help">{plan.help}</p>}
  <div className="edit-actions">
   {plan&&plan.primary!=='drag'&&<a className="button-link" download={filename} href={url}>Download sticker</a>}
   {plan?.share&&<button onClick={()=>act('share')}>Send to an app</button>}
   {plan?.still&&<button onClick={()=>act('copy-png')}>Copy still image</button>}
   <button onClick={()=>act('save')}>Save to my library</button>
  </div>
  <p role="status">{message}</p>
 </>;
}
