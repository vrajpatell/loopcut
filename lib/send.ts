// How a finished sticker gets into WhatsApp as a real sticker on each device.
//
// - iPhone and iPad: press and hold a GIF, tap Copy, and paste it into a
//   WhatsApp chat; WhatsApp sends pasted GIFs and cut-out images as stickers.
//   Safari only lets a page copy text and PNG, so moving stickers rely on the
//   system press-and-hold copy, which keeps every GIF frame.
// - Android and computers: browsers hand shared or pasted files to WhatsApp
//   as photos. WhatsApp's own sticker maker (sticker icon → Create) turns a
//   saved file into a sticker.
export type Platform='ios'|'android'|'desktop';
export type SendPlan={platform:Platform;holdToCopy:boolean;copyButton:boolean;steps:string[];note:string};

export function detectPlatform(ua:string,maxTouchPoints=0,platform=''):Platform{
 if(/iPhone|iPad|iPod/.test(ua)||(platform==='MacIntel'&&maxTouchPoints>1))return 'ios';
 if(/Android/.test(ua))return 'android';
 return 'desktop';
}

export function planSend(platform:Platform,animated:boolean):SendPlan{
 if(platform==='ios')return {
  platform,holdToCopy:true,copyButton:!animated,
  steps:[animated?'Press and hold the sticker, then tap Copy.':'Tap Copy sticker, or press and hold it and tap Copy.','Open a WhatsApp chat, paste and tap Send. It arrives as a sticker.'],
  note:animated?'Press and hold keeps the animation. Copy buttons in Safari can only copy still images.':''
 };
 const where=platform==='android'?'In a WhatsApp chat, tap the sticker icon → Create':'In WhatsApp Web or Desktop, open Emoji → Stickers → Create';
 return {
  platform,holdToCopy:false,copyButton:false,
  steps:['Download the sticker.',where+' and choose the downloaded sticker.'],
  note:animated?'Browsers send shared files to WhatsApp as photos, so use Create. For moving stickers that always stay animated, add them to a pack from My library.':''
 };
}
