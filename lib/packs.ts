// Sticker-pack planning and archive layout. Pure functions, so they run in
// the browser and in the Node test suite.
import {describeWebp,inspectSticker} from '../public/validate.mjs';

export type PackTarget='whatsapp'|'telegram';
export type PackItem={name:string;bytes:Uint8Array};
export type PackPlan={ok:boolean;animated:boolean;problems:string[];notes:string[];stills:number[]};

// WhatsApp: https://github.com/WhatsApp/stickers (Android/README.md)
// Telegram: https://core.telegram.org/stickers and /import-stickers
export const packRules={
 whatsapp:{min:3,max:30,side:512,staticBytes:100_000,animatedBytes:500_000,trayBytes:50_000,traySide:96,textMax:128},
 telegram:{min:1,max:120,side:512,staticBytes:512_000,iconSide:100,textMax:64}
} as const;

const label=(item:PackItem,i:number)=>'“'+(item.name||'Sticker '+(i+1))+'”';

export function planPack(items:PackItem[],target:PackTarget,meta:{title:string;author?:string}):PackPlan{
 const problems:string[]=[],notes:string[]=[],stills:number[]=[];
 const kinds=items.map((item,i)=>{try{return describeWebp(item.bytes)}catch{problems.push(label(item,i)+' is not a readable WebP sticker.');return null}});
 const animatedCount=kinds.filter(k=>k?.animated).length,staticCount=kinds.filter(k=>k&&!k.animated).length;
 const title=meta.title.trim();
 if(!title)problems.push('Give the pack a title.');
 if(target==='whatsapp'){
  const r=packRules.whatsapp;
  if(items.length<r.min)problems.push('WhatsApp packs need at least '+r.min+' stickers. This collection has '+items.length+'.');
  if(items.length>r.max)problems.push('WhatsApp packs hold at most '+r.max+' stickers. Split this collection.');
  if(title.length>r.textMax||(meta.author||'').trim().length>r.textMax)problems.push('Keep the title and author under '+r.textMax+' characters.');
  if(animatedCount&&staticCount)problems.push('This collection mixes '+animatedCount+' animated and '+staticCount+' static stickers. WhatsApp packs must be all one kind, so move them into separate collections.');
  items.forEach((item,i)=>{
   const k=kinds[i];if(!k)return;
   if(k.width!==r.side||k.height!==r.side){problems.push(label(item,i)+' is '+k.width+' × '+k.height+'. Recreate it with the WhatsApp 512 × 512 canvas.');return;}
   try{inspectSticker(item.bytes,{width:r.side,height:r.side,animated:k.animated,maxBytes:k.animated?r.animatedBytes:r.staticBytes,alpha:false})}
   catch(e){problems.push(label(item,i)+' does not meet WhatsApp limits ('+(e instanceof Error?e.message.replace('Sticker validation failed: ',''):'invalid')+').')}
  });
 }else{
  const r=packRules.telegram;
  if(!items.length)problems.push('Add at least one sticker to this collection.');
  if(items.length>r.max)problems.push('Telegram sets hold at most '+r.max+' stickers. Split this collection.');
  if(title.length>r.textMax)problems.push('Keep the title under '+r.textMax+' characters.');
  items.forEach((item,i)=>{
   const k=kinds[i];if(!k)return;
   if(Math.max(k.width,k.height)!==r.side){problems.push(label(item,i)+' is '+k.width+' × '+k.height+'. Telegram needs one side to be exactly 512 px.');return;}
   if(k.animated)stills.push(i);
   else if(item.bytes.length>r.staticBytes)problems.push(label(item,i)+' is over 512 KB.');
  });
  if(stills.length)notes.push(stills.length+' animated '+(stills.length===1?'sticker is':'stickers are')+' included as still images. Telegram does not accept animated WebP; its moving stickers use WEBM video.');
 }
 return {ok:!problems.length,animated:animatedCount>0&&!staticCount,problems,notes,stills};
}

const text=(s:string)=>new TextEncoder().encode(s);
const pad=(i:number,n:number)=>String(i+1).padStart(Math.max(2,String(n).length),'0');

// .wastickers is the zip layout read by sticker-maker apps that hand packs to
// WhatsApp: title.txt, author.txt, a 96 × 96 tray PNG and 512 × 512 WebPs.
export function whatsappFiles(meta:{title:string;author:string},items:PackItem[],tray:Uint8Array):Record<string,Uint8Array>{
 const files:Record<string,Uint8Array>={'title.txt':text(meta.title.trim()),'author.txt':text(meta.author.trim()||'LoopCut'),'tray.png':tray};
 items.forEach((item,i)=>{files[pad(i,items.length)+'.webp']=item.bytes});
 return files;
}

export function telegramFiles(meta:{title:string},items:{bytes:Uint8Array;ext:'webp'|'png'}[],icon:Uint8Array):Record<string,Uint8Array>{
 const files:Record<string,Uint8Array>={'icon.png':icon};
 items.forEach((item,i)=>{files[pad(i,items.length)+'.'+item.ext]=item.bytes});
 files['HOW-TO-ADD.txt']=text([
  'Telegram sticker set: '+meta.title.trim(),'',
  '1. Open Telegram and start a chat with @Stickers.',
  '2. Send /newpack and give the set the name above.',
  '3. Send each numbered file in order as a file, and reply with an emoji after each one.',
  '4. When all stickers are in, send /publish.',
  '5. When the bot asks for an icon, send icon.png. Then choose a short name for the set link.',''
 ].join('\n'));
 return files;
}

export function packFileName(title:string,target:PackTarget){
 const base=title.replace(/[^\p{L}\p{N} _-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,60).trim()||'LoopCut pack';
 return target==='whatsapp'?base+'.wastickers':base+' Telegram.zip';
}
