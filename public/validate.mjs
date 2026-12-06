// Validates the self-contained full-frame WebP files produced by LoopCut.
export function inspectSticker(bytes,{width=512,height=512,animated=false,maxBytes=animated?500000:100000,alpha=true}={}) {
 const invalid=why=>{throw Error('Sticker validation failed: '+why)};
 if(bytes.length>maxBytes||bytes.length<20)invalid('file size');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const tag=p=>String.fromCharCode(...bytes.subarray(p,p+4));
 const u24=p=>bytes[p]+256*bytes[p+1]+65536*bytes[p+2];
 if(tag(0)!=='RIFF'||tag(8)!=='WEBP'||view.getUint32(4,true)!==bytes.length-8)invalid('container length');
 function chunks(start,end){
  const list=[];
  for(let p=start;p<end;){
   if(p+8>end)invalid('truncated chunk');
   const type=tag(p),n=view.getUint32(p+4,true),at=p+8,next=at+n+(n%2);
   if(next>end)invalid('truncated payload');list.push({type,n,at});p=next;
  }
  return list;
 }
 function picture(parts){
  const images=parts.filter(c=>c.type==='VP8 '||c.type==='VP8L');
  if(images.length!==1)invalid('missing or extra image');
  const {type,n,at}=images[0];
  if(type==='VP8L'){
   if(n<5||bytes[at]!==47)invalid('lossless header');
   const bits=view.getUint32(at+1,true);
   return [1+(bits&16383),1+((bits>>>14)&16383),Boolean(bits&0x10000000)];
  }
  if(n<10||u24(at+3)!==0x2a019d)invalid('lossy header');
  return [view.getUint16(at+6,true)&16383,view.getUint16(at+8,true)&16383,parts.some(c=>c.type==='ALPH'&&c.n>0)];
 }
 const sections=chunks(12,bytes.length);
 const ext=sections.find(c=>c.type==='VP8X');
 if(ext&&(ext.n!==10||u24(ext.at+4)+1!==width||u24(ext.at+7)+1!==height))invalid('canvas dimensions');
 const frames=sections.filter(c=>c.type==='ANMF'),anim=sections.filter(c=>c.type==='ANIM');
 if(animated?(frames.length<2||anim.length!==1||anim[0].n!==6||!ext||!(bytes[ext.at]&2)):(frames.length||anim.length))invalid('animation metadata');
 let duration=0;
 function check(parts){
  const [w,h,a]=picture(parts);if(w!==width||h!==height)invalid('decoded dimensions');
  if(alpha&&!a)invalid('missing alpha channel');
 }
 if(animated){
  for(const f of frames){
   const p=f.at;
   if(f.n<24||u24(p)||u24(p+3)||u24(p+6)+1!==width||u24(p+9)+1!==height)invalid('frame bounds');
   const ms=u24(p+12);if(ms<8)invalid('frame duration');duration+=ms;
   check(chunks(p+16,p+f.n));
  }
  if(duration>10000)invalid('duration exceeds 10 seconds');
 }else check(sections);
 return {width,height,frames:animated?frames.length:1,durationMs:duration,bytes:bytes.length};
}

// Reads the canvas size and animation flag of a WebP without decoding it.
export function describeWebp(bytes) {
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const tag=p=>String.fromCharCode(...bytes.subarray(p,p+4));
 const u24=p=>bytes[p]+256*bytes[p+1]+65536*bytes[p+2];
 if(bytes.length<30||tag(0)!=='RIFF'||tag(8)!=='WEBP')throw Error('Not a WebP file');
 const type=tag(12),at=20;
 if(type==='VP8X')return {width:u24(at+4)+1,height:u24(at+7)+1,animated:Boolean(bytes[at]&2)};
 if(type==='VP8L'){const bits=view.getUint32(at+1,true);return {width:1+(bits&16383),height:1+((bits>>>14)&16383),animated:false};}
 if(type==='VP8 ')return {width:view.getUint16(at+6,true)&16383,height:view.getUint16(at+8,true)&16383,animated:false};
 throw Error('Unknown WebP layout');
}
