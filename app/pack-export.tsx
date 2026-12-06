'use client';
import {useMemo,useState} from 'react';
import type {Entry} from '../lib/library';
import {planPack,whatsappFiles,telegramFiles,packFileName,packRules,type PackTarget,type PackPlan} from '../lib/packs';

// Renders the first frame of a sticker into a square PNG (tray icons, Telegram stills).
async function stillPng(blob:Blob,side:number):Promise<Uint8Array>{
 const bitmap=await createImageBitmap(blob);
 const canvas=Object.assign(document.createElement('canvas'),{width:side,height:side});
 const ctx=canvas.getContext('2d')!;
 const scale=Math.min(side/bitmap.width,side/bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;
 ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,(side-w)/2,(side-h)/2,w,h);bitmap.close();
 const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed.')),'image/png'));
 canvas.width=1;
 return new Uint8Array(await png.arrayBuffer());
}

function download(files:Record<string,Uint8Array>,name:string,zipSync:(f:Record<string,Uint8Array>,o:{level:0})=>Uint8Array){
 const url=URL.createObjectURL(new Blob([new Uint8Array(zipSync(files,{level:0})).buffer],{type:'application/zip'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function PackExport({rows}:{rows:Entry[]}){
 const packs=useMemo(()=>[...new Set(rows.map(r=>r.pack))].sort((a,b)=>a.localeCompare(b)),[rows]);
 const [pack,setPack]=useState<string|null>(null),[target,setTarget]=useState<PackTarget>('whatsapp');
 const [title,setTitle]=useState(''),[author,setAuthor]=useState(''),[plan,setPlan]=useState<PackPlan|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const chosen=pack??packs[0]??'';
 const members=rows.filter(r=>r.pack===chosen).sort((a,b)=>a.date-b.date);
 const shownTitle=title||chosen||'My LoopCut stickers';
 function reset(){setPlan(null);setStatus('')}
 async function build(){
  if(busy)return;setBusy(true);setStatus('Checking stickers…');
  try{
   const items=await Promise.all(members.map(async r=>({name:r.name,bytes:new Uint8Array(await r.blob.arrayBuffer())})));
   const result=planPack(items,target,{title:shownTitle,author});setPlan(result);
   if(!result.ok){setStatus('');return;}
   const {zipSync}=await import('fflate');
   if(target==='whatsapp'){
    setStatus('Making the tray icon…');
    const tray=await stillPng(members[0].blob,packRules.whatsapp.traySide);
    if(tray.length>packRules.whatsapp.trayBytes)throw Error('The tray icon is over 50 KB. Put a simpler sticker first in this collection.');
    download(whatsappFiles({title:shownTitle,author},items,tray),packFileName(shownTitle,'whatsapp'),zipSync);
    setStatus('Pack downloaded. Open it with a sticker-maker app to add it to WhatsApp.');
   }else{
    setStatus('Preparing Telegram files…');
    const files=await Promise.all(items.map(async(item,i)=>result.stills.includes(i)?{bytes:await stillPng(members[i].blob,packRules.telegram.side),ext:'png' as const}:{bytes:item.bytes,ext:'webp' as const}));
    const icon=await stillPng(members[0].blob,packRules.telegram.iconSide);
    download(telegramFiles({title:shownTitle},files,icon),packFileName(shownTitle,'telegram'),zipSync);
    setStatus('Files downloaded. Follow HOW-TO-ADD.txt inside the ZIP to publish them with @Stickers.');
   }
  }catch(e){setStatus(e instanceof Error?e.message:'Could not build this pack.')}
  finally{setBusy(false)}
 }
 if(!rows.length)return null;
 return <details className="pack-export"><summary>Make a sticker pack</summary>
  <p>Turn one collection into a pack for WhatsApp or Telegram. Set a sticker’s collection above to group it.</p>
  <div className="settings">
   <label>Collection<select value={chosen} onChange={e=>{setPack(e.target.value);setTitle('');reset()}}>{packs.map(p=><option key={p} value={p}>{(p||'Unsorted')+' ('+rows.filter(r=>r.pack===p).length+')'}</option>)}</select></label>
   <label>For<select value={target} onChange={e=>{setTarget(e.target.value as PackTarget);reset()}}><option value="whatsapp">WhatsApp (.wastickers)</option><option value="telegram">Telegram (@Stickers files)</option></select></label>
  </div>
  <div className="settings">
   <label>Pack title<input value={title} placeholder={chosen||'My LoopCut stickers'} maxLength={128} onChange={e=>{setTitle(e.target.value);reset()}}/></label>
   {target==='whatsapp'&&<label>Author<input value={author} placeholder="LoopCut" maxLength={128} onChange={e=>{setAuthor(e.target.value);reset()}}/></label>}
  </div>
  <p className="pack-hint">{target==='whatsapp'
   ?'WhatsApp packs need 3–30 stickers made with the 512 × 512 canvas, all animated or all static. WhatsApp adds packs through apps, so open the file with a sticker-maker app such as Sticker Maker (Android) or Sticker Maker Studio (iOS).'
   :'Telegram accepts static stickers. Animated stickers are added as their first frame. The ZIP includes an icon and step-by-step instructions for the @Stickers bot.'}</p>
  {plan&&!plan.ok&&<ul className="pack-problems" role="alert">{plan.problems.map(p=><li key={p}>{p}</li>)}</ul>}
  {plan?.ok&&plan.notes.map(n=><p key={n} className="pack-hint">{n}</p>)}
  <button className="primary lime" disabled={busy||!members.length} onClick={build}>{busy?'Building…':'Download '+(target==='whatsapp'?'WhatsApp':'Telegram')+' pack ('+members.length+')'}</button>
  <p role="status">{status}</p>
 </details>;
}
