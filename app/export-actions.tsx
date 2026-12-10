'use client';
import {useEffect,useState} from 'react';
import {saveSticker} from '../lib/library';
import {engine} from '../lib/media-engine';
import {detectPlatform,planSend,type SendPlan} from '../lib/send';
import {describeWebp} from '../public/validate.mjs';

export function ExportActions({blob,url,name,format}:{blob:Blob;url:string;name:string;format:string}){
 const [plan,setPlan]=useState<SendPlan|null>(null),[gif,setGif]=useState(''),[message,setMessage]=useState('');
 const filename=(name.replace(/\.[^.]+$/,'').replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,70)||'LoopCut')+'.webp';
 useEffect(()=>{
  let live=true;
  (async()=>{
   let animated=/animated/i.test(format);
   try{animated=describeWebp(new Uint8Array(await blob.slice(0,64).arrayBuffer())).animated}catch{}
   if(live)setPlan(planSend(detectPlatform(navigator.userAgent,navigator.maxTouchPoints,navigator.platform),animated));
  })();
  return()=>{live=false};
 },[blob,format]);
 // iPhone: show a GIF so the system press-and-hold Copy carries every frame into WhatsApp.
 useEffect(()=>{
  if(!plan?.holdToCopy)return;
  const controller=new AbortController();let made='';
  engine().then(e=>e.clipboardGif(blob,controller.signal)).then(g=>{made=URL.createObjectURL(g);setGif(made)}).catch(()=>{});
  return()=>{controller.abort();if(made)URL.revokeObjectURL(made)};
 },[plan,blob]);
 async function copyStill(){
  try{
   const png=(async()=>{const image=new Image();image.src=url;await image.decode();
    const c=Object.assign(document.createElement('canvas'),{width:image.naturalWidth,height:image.naturalHeight});
    c.getContext('2d')!.drawImage(image,0,0);
    return new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed.')),'image/png'));})();
   await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
   setMessage('Copied. Paste it into your WhatsApp chat.');
  }catch{setMessage('Press and hold the sticker, then tap Copy.')}
 }
 async function save(){try{setMessage(await saveSticker(name,blob,format))}catch{setMessage('Could not save to the library.')}}
 const ios=plan?.platform==='ios';
 return <>
  <div className="result-art"><img src={ios&&gif?gif:url} alt={name}/></div>
  <p>{format} · {(blob.size/1000).toFixed(1)} KB</p>
  {plan&&<ol className="send-steps">{plan.steps.map(s=><li key={s}>{s}</li>)}</ol>}
  {plan?.copyButton&&<button className="primary lime" onClick={copyStill}>Copy sticker</button>}
  {!ios&&<a className="primary lime" download={filename} href={url}>Download sticker</a>}
  {plan?.note&&<p className="send-help">{plan.note}</p>}
  <div className="edit-actions">{ios&&<a className="button-link" download={filename} href={url}>Download sticker</a>}<button onClick={save}>Save to my library</button></div>
  <p role="status">{message}</p>
 </>;
}
