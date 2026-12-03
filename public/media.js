import {inspectSticker} from './validate.mjs';
import {parseGIF,decompressFrame} from './vendor/gif.js';
import {defaultOptions} from './vendor/webp-options.js';

const limit = 32*1024*1024;
const canvas = (w,h) => Object.assign(document.createElement('canvas'), {width:w,height:h});
function eventOnce(el,event,action) {
  return new Promise((resolve,reject)=>{
    const end=(fn,v)=>{clearTimeout(timer);el.removeEventListener(event,done);el.removeEventListener('error',fail);fn(v)};
    const done=()=>end(resolve);const fail=()=>end(reject,Error('This video codec cannot be played here. Try an MP4 or GIF.'));
    const timer=setTimeout(fail,12000);
    el.addEventListener(event,done);el.addEventListener('error',fail);action();
  });
}
export async function fetchMedia(url) {
  const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(35000),referrerPolicy:url.startsWith('https://video.twimg.com/')?'no-referrer':undefined,credentials:url.startsWith('/')?'same-origin':'omit'});
  if(!res.ok) {const data=await res.json().catch(()=>({}));throw Error(data.error || 'The media host could not provide this file (HTTP '+res.status+').');}
  if(Number(res.headers.get('content-length'))>limit)throw Error('Choose a file under 32 MB.');
  const reader=res.body.getReader(), parts=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('Choose a file under 32 MB.');}parts.push(value);}
  return new Blob(parts,{type:res.headers.get('content-type')||''});
}
export async function fromLink(text,resolveXPost) {
  let u;
  try {u = new URL(text);} catch {throw Error('Enter a complete link beginning with https://.');}
  if(!['http:','https:'].includes(u.protocol) || u.username || u.password)throw Error('Use a public https:// media link.');
  if(/^(?:(?:www|mobile|m)\.)?(?:x|twitter)\.com$/.test(u.hostname)){
    const id=u.pathname.match(/\/status(?:es)?\/(\d+)(?:\/|$)/)?.[1];
    if(!id)throw Error('Paste a link to an individual X post containing a clip or GIF.');
    u=new URL(await resolveXPost(id));
  }
  if(/^(www\.)?giphy\.com$/.test(u.hostname)) {
    const id=u.pathname.match(/\/(?:gifs|stickers)\/(?:[^/]*-)?([a-zA-Z0-9]+)\/?$/)?.[1];
    if(id)u=new URL('https://media.giphy.com/media/'+id+'/giphy.gif');
  }
  const proxy=/^(?:video\.twimg\.com|pbs\.twimg\.com|(?:i|media\d*)\.giphy\.com|media\.tenor\.com)$/.test(u.hostname);
  if(proxy){try{return await fetchMedia(u.href);}catch{/* Use the validated relay. */}}
  return fetchMedia('/api/source?url='+encodeURIComponent(u.href));
}
function gifSource(buffer){
  const gif=parseGIF(buffer),frames=gif.frames.filter(f=>f.image);
  const {width,height}=gif.lsd;
  if(!frames.length || width*height>5000000 || frames.length>2400 || frames.some(f=>f.image.descriptor.width*f.image.descriptor.height>5000000))throw Error('This GIF is too complex. Try a smaller version.');
  let total=0;const times=frames.map(f=>total+=Math.max(20,(f.gce?.delay||10)*10));
  const screen=canvas(width,height), patch=canvas(1,1),ctx=screen.getContext('2d',{willReadFrequently:true});
  let current=-1,previous=null,backup=null;
  return {width,height,duration:total/1000,animated:frames.length>1,kind:'GIF',close(){screen.width=patch.width=1;backup=null;},
    at(sec) {
      let target=times.findIndex(t=>t>sec*1000+0.01);if(target<0)target=times.length-1;
      if(target<current){current=-1;previous=null;backup=null;ctx.clearRect(0,0,width,height);}
      while(current<target) {
        if(previous?.disposalType===2){const d=previous.dims;ctx.clearRect(d.left,d.top,d.width,d.height);}
        if(previous?.disposalType===3 && backup)ctx.putImageData(backup,0,0);
        const f=decompressFrame(frames[++current],gif.gct,true),d=f.dims;
        backup=f.disposalType===3?ctx.getImageData(0,0,width,height):null;
        patch.width=d.width;patch.height=d.height;patch.getContext('2d').putImageData(new ImageData(f.patch,d.width,d.height),0,0);
        ctx.drawImage(patch,d.left,d.top);previous=f;
      }
      return screen;
    }};
}
export async function openMedia(blob){
  if(!blob.size || blob.size>limit)throw Error('Choose a nonempty file under 32 MB.');
  const bytes=new Uint8Array(await blob.slice(0,16).arrayBuffer());
  if(String.fromCharCode(...bytes.slice(0,3))==='GIF')return gifSource(await blob.arrayBuffer());
  const url=URL.createObjectURL(blob);
  const signature=String.fromCharCode(...bytes);
  const still=signature.startsWith('\x89PNG\r\n\x1a\n') || (bytes[0]===255&&bytes[1]===216&&bytes[2]===255) || (signature.startsWith('RIFF')&&signature.slice(8,12)==='WEBP');
  if(!still && !(signature.slice(4,8)==='ftyp'||(bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163))){URL.revokeObjectURL(url);throw Error('Choose a PNG, JPEG, GIF, WebP, MP4, MOV or WebM file.');}
  if(still){
    const img=new Image();try{await eventOnce(img,'load',()=>img.src=url);if(img.width*img.height>16000000)throw Error('Choose an image below 16 megapixels.');return {width:img.width,height:img.height,duration:0,animated:false,kind:'Image',at:()=>img,close:()=>URL.revokeObjectURL(url)};}catch(e){URL.revokeObjectURL(url);throw e;}
  }
  const video=document.createElement('video');video.preload='auto';video.muted=true;video.playsInline=true;
  const close=()=>{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);};
  try{
    await eventOnce(video,'loadeddata',()=>{video.src=url;video.load();});
    if(!Number.isFinite(video.duration) || !video.duration)throw Error('This video has no readable duration. Try an MP4 export.');
    if(video.duration>600||video.videoWidth*video.videoHeight>9000000)throw Error('Choose a clip under 10 minutes and 9 megapixels.');
    return {width:video.videoWidth,height:video.videoHeight,duration:video.duration,animated:true,kind:'Video',close,
      async at(sec){const t=Math.min(sec,Math.max(0,video.duration-0.001));if(Math.abs(video.currentTime-t)>0.0001)await eventOnce(video,'seeked',()=>{video.currentTime=t;});return video;}};
  }catch(e){close();throw e;}
}
export function draw(ctx,media,frame,fit,inset=0) {
  const {width,height}=ctx.canvas;ctx.clearRect(0,0,width,height);
  const ratio=(fit==='fill'?Math.max:Math.min)((width-2*inset)/media.width,(height-2*inset)/media.height);
  const w=media.width*ratio,h=media.height*ratio;ctx.drawImage(frame,(width-w)/2,(height-h)/2,w,h);
}
const ascii=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
function little(n,bytes){return Uint8Array.from({length:bytes},(_,i)=>(n>>>(8*i))&255);}
function join(...arr){const out=new Uint8Array(arr.reduce((n,a)=>n+a.length,0));let off=0;for(const a of arr){out.set(a,off);off+=a.length;}return out;}
function chunk(name,data){return join(ascii(name),little(data.length,4),data,new Uint8Array(data.length%2));}
function payload(bytes){
  const chunks=[];
  for(let i=12;i+8<=bytes.length;){const name=String.fromCharCode(...bytes.slice(i,i+4)),size=new DataView(bytes.buffer,bytes.byteOffset+i+4,4).getUint32(0,true);
    const end=i+8+size+(size%2);if(end>bytes.length)throw Error('Incomplete WebP frame.');
    if(['ALPH','VP8 ','VP8L'].includes(name))chunks.push(bytes.slice(i,end));i=end;}
  return join(...chunks);
}
export function animation(frames,width=512,height=width){
  const chunks=[chunk('VP8X',join(Uint8Array.of(0x12,0,0,0),little(width-1,3),little(height-1,3))),chunk('ANIM',new Uint8Array(6))];
  for(const f of frames){chunks.push(chunk('ANMF',join(new Uint8Array(6),little(width-1,3),little(height-1,3),little(f.ms,3),Uint8Array.of(2),payload(f.bytes))));}
  const body=join(ascii('WEBP'),...chunks);return new Blob([ascii('RIFF'),little(body.length,4),body],{type:'image/webp'});
}
let wasm, native=true;
async function encode(c,q) {
  if(native){
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',q));
    if(blob?.type==='image/webp')return new Uint8Array(await blob.arrayBuffer());
    native=false;
  }
  wasm??=import('./vendor/webp_enc.js').then(m=>m.default({locateFile:()=>'/vendor/webp_enc.wasm'}));
  const encoder=await wasm;const image=c.getContext('2d').getImageData(0,0,c.width,c.height);
  return new Uint8Array(encoder.encode(image.data,c.width,c.height,{...defaultOptions,quality:q*100}));
}
export async function exportSticker(media,start,end,fit,progress,side=512,budget=0,width=side,height=side,whatsapp=false) {
  if(![256,384,512,768,1024].includes(side))throw Error("Choose a supported size.");
  const output=canvas(width,height),ctx=output.getContext('2d',{willReadFrequently:true});
  const duration=Math.max(0,end-start);
  if(duration>10.00001)throw Error('Shorten the selection to 10 seconds or increase playback speed.');
  const animated=media.animated;
  const max=budget || (animated?500000:100000);
  const attempts=[[12,.82],[10,.64],[8,.48],[6,.37],[4,.25],[3,.15]];
  for(let pass=0;pass<attempts.length;pass++){
    const [fps,q]=attempts[pass],count=animated?Math.max(2,Math.round(duration*fps)):1;
    const frames=[];let sum=0;
    const report=completed=>{
      if(pass===0)progress('Encoding frames · '+completed+'/'+count,Math.min(99,Math.floor(100*completed/count)));
      else progress('Optimizing size · pass '+pass+' · frame '+completed+'/'+count);
    };
    report(0);
    for(let i=0;i<count;i++){
      const frame=await media.at(start+i*duration/count);draw(ctx,media,frame,fit,whatsapp?2:0);
      // Resolve deferred draws before serialization. A valid WebP container can still be an empty frame.
      const pixels=ctx.getImageData(0,0,width,height).data;
      let visible=false;
      for(let a=3;a<pixels.length;a+=4){if(pixels[a]){visible=true;break;}}
      if(!visible)throw Error('The frame is fully transparent. Adjust the selection or keep the original background.');
      const bytes=await encode(output,q);
      const ms=Math.round((i+1)*duration*1000/count)-Math.round(i*duration*1000/count);
      const previous=frames.at(-1);
      if(animated && i+1<count && previous && previous.bytes.length===bytes.length && previous.bytes.every((v,j)=>v===bytes[j]))previous.ms+=ms;
      else {frames.push({bytes,ms});sum+=bytes.length;}
      if(sum>max)break;
      if(i+1<count)report(i+1);
    }
    if(sum<=max){const blob=animated?animation(frames,width,height):new Blob([frames[0].bytes],{type:'image/webp'});if(blob.size<=max){progress('Validating output');
      inspectSticker(new Uint8Array(await blob.arrayBuffer()),{width,height,animated,maxBytes:max,alpha:whatsapp});
      const bitmap=await createImageBitmap(blob).catch(()=>null);
      if(bitmap){if(bitmap.width!==width||bitmap.height!==height)throw Error('Output could not be decoded at the requested size.');bitmap.close();}
      progress('Completed',100);return blob;}}
  }
  throw Error('This clip exceeds the selected file limit. Shorten the selection or simplify the effects and retry.');
}

window.LoopcutEngine={openMedia,fromLink,fetchMedia,draw,exportSticker};

// Studio exports use complete, independently decodable ANMF frames. Rebuild
// still WebPs for resizing without relying on a browser's GIF/WebP playback clock.
export async function clipboardGif(blob,signal){
  const b=new Uint8Array(await blob.arrayBuffer());
  const tag=(p)=>String.fromCharCode(...b.subarray(p,p+4));
  const u24=p=>b[p]+256*b[p+1]+65536*b[p+2];
  const view=new DataView(b.buffer);
  const frames=[];
  let duration=0;
  for(let p=12;p+8<=b.length;){
    const n=view.getUint32(p+4,true),at=p+8;
    if(at+n>b.length)throw Error('This sticker file is incomplete.');
    if(tag(p)==='ANMF'){
      if(n<24)throw Error('This animation frame is incomplete.');
      const width=u24(at+6)+1,height=u24(at+9)+1,ms=u24(at+12);
      const imageData=b.subarray(at+16,at+n);
      const header=tag(at+16)==='ALPH'?chunk('VP8X',join(Uint8Array.of(16,0,0,0),little(width-1,3),little(height-1,3))):new Uint8Array();
      const body=join(ascii('WEBP'),header,imageData);
      frames.push({end:(duration+=ms)/1000,blob:new Blob([ascii('RIFF'),little(body.length,4),body],{type:'image/webp'}),full:u24(at)===0 && u24(at+3)===0 && (b[at+15]&2)!==0});
    }
    p=at+n+(n%2);
  }
  const {GIFEncoder,quantize,applyPalette}=await import('./vendor/gifenc.js');
  const gif=GIFEncoder();
  let previousEnd=0;
  if(!frames.length)frames.push({blob,end:0,full:true});
  for(const frame of frames){
    signal.throwIfAborted();
    if(!frame.full)throw Error('This sticker uses unsupported partial frames.');
    const media=await openMedia(frame.blob);
    try{
      const output=canvas(media.width,media.height);
      const ctx=output.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(await media.at(0),0,0);
      const pixels=ctx.getImageData(0,0,output.width,output.height).data;
      const format='rgba4444';
      const palette=quantize(pixels,256,{format,oneBitAlpha:true});
      const transparentIndex=palette.findIndex(color=>color[3]===0);
      const indices=applyPalette(pixels,palette,format);
      const end=Math.round(frame.end*100)*10;
      gif.writeFrame(indices,output.width,output.height,{palette,delay:end-previousEnd,
        transparent:transparentIndex>=0,transparentIndex:Math.max(0,transparentIndex),dispose:2});
      previousEnd=end;
      output.width=output.height=1;
    }finally{media.close();}
  }
  gif.finish();
  return new Blob([gif.bytes()],{type:'image/gif'});
}
window.LoopcutEngine.clipboardGif=clipboardGif;
