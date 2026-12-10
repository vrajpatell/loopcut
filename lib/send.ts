// Chooses how a finished sticker leaves LoopCut on this device, so animated
// stickers keep moving wherever the platform allows it.
//
// Browsers decide what a web page may put on the clipboard. Chromium on
// Android and desktop only accepts still PNG images there, so copying cannot
// carry animation on those devices. Sending the file itself (share sheet,
// drag and drop) or Safari's press-and-hold copy of a GIF keeps every frame.
export type Caps={
 shareFiles:boolean; // navigator.canShare accepts the sticker file
 clipWebp:boolean;   // ClipboardItem.supports('image/webp')
 clipGif:boolean;    // ClipboardItem.supports('image/gif')
 clipPng:boolean;    // ClipboardItem.supports('image/png')
 apple:boolean;      // iPhone or iPad WebKit
 safari:boolean;     // Safari itself (other iOS browsers do not copy GIF animation)
 touch:boolean;      // coarse pointer
};
export type Primary='copy-webp'|'copy-gif'|'copy-png'|'share'|'drag';
export type SendPlan={
 primary:Primary;
 label:string;
 help:string;
 still:boolean;        // offer "Copy still image" as an extra
 share:boolean;        // offer the share sheet as an extra
 holdGif:boolean;      // show a GIF that press-and-hold copies with motion
 draggable:boolean;    // the preview can be dragged into a chat
};

export function planSend(c:Caps,animated:boolean):SendPlan{
 const holdGif=animated&&c.apple&&c.safari;
 const draggable=!c.touch;
 if(!animated){
  if(c.clipPng)return {primary:'copy-png',label:'Copy sticker',help:'Paste it into any chat.',still:false,share:c.shareFiles,holdGif:false,draggable};
  if(c.shareFiles)return {primary:'share',label:'Send sticker',help:'Pick WhatsApp or another app in the share menu.',still:false,share:false,holdGif:false,draggable};
  return {primary:'drag',label:'Download sticker',help:'Or drag the sticker straight into your chat.',still:false,share:false,holdGif:false,draggable:true};
 }
 const extras={still:c.clipPng,holdGif,draggable};
 if(c.clipWebp)return {primary:'copy-webp',label:'Copy sticker',help:'Paste it into any chat. It keeps moving.',share:c.shareFiles,...extras};
 if(c.clipGif)return {primary:'copy-gif',label:'Copy sticker',help:'Paste it into any chat. It keeps moving.',share:c.shareFiles,...extras};
 if(c.shareFiles)return {primary:'share',label:'Send sticker',
  help:holdGif?'Pick WhatsApp in the share menu, or press and hold the sticker and tap Copy. Both keep it moving.':'Pick WhatsApp in the share menu. It keeps moving.',
  share:false,...extras};
 if(holdGif)return {primary:'copy-gif',label:'Copy sticker',help:'Press and hold the sticker, tap Copy, then paste. It keeps moving.',share:false,...extras};
 return {primary:'drag',label:'Download sticker',help:'Drag the sticker into your WhatsApp chat to send it moving. Copying here only gives a still image.',share:false,...extras,draggable:true};
}

export function detectCaps(file:File):Caps{
 const supports=(t:string)=>{try{return Boolean(navigator.clipboard?.write&&window.ClipboardItem?.supports?.(t))}catch{return false}};
 const ua=navigator.userAgent;
 const apple=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 let shareFiles=false;try{shareFiles=Boolean(navigator.canShare?.({files:[file]}))}catch{}
 return {
  shareFiles,clipWebp:supports('image/webp'),clipGif:supports('image/gif'),clipPng:supports('image/png'),
  apple,safari:apple&&/Safari\//.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua),
  touch:typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches
 };
}
