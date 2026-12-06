import type {Media} from './media-engine';
import {personProvider,type SubjectMode,type SegmentationProvider} from './person-provider';
import {outlineMask,hexColor} from './outline';
export const defaults={person:false,mode:"all" as SubjectMode,quality:"Balanced",points:[] as {x:number;y:number}[],selected:[15] as number[],color:'#ffffff',replace:false,padding:4,angle:0,zoom:1,
 flip:false,flipY:false,brightness:1,contrast:1,saturation:1,caption:'',fontSize:32,ink:'#ffffff',speed:1,reverse:false,still:false,outline:0,outlineColor:'#ffffff'};
export type Edits=typeof defaults;
export function editedMedia(media:Media,options:Edits,start:number,end:number,signal:AbortSignal){
 const scale=Math.min(1,1024/Math.max(media.width,media.height));
 const width=Math.max(1,Math.round(media.width*scale)),height=Math.max(1,Math.round(media.height*scale));
 const input=document.createElement('canvas'),output=document.createElement('canvas');
 for(const canvas of [input,output]){canvas.width=width;canvas.height=height}
 const ctx=input.getContext('2d')!,out=output.getContext('2d',{willReadFrequently:options.outline>0})!;
 const stroke=options.outline>0?document.createElement('canvas'):null;
 if(stroke){stroke.width=width;stroke.height=height}
 let provider:SegmentationProvider|undefined;
 // Outline thickness is a share of the longest edge, so it looks the same in the preview and the export.
 const radius=options.outline*Math.max(width,height)/100;
 const duration=options.still?0:(end-start)/options.speed;
 return {width,height,duration,kind:media.kind,animated:!options.still&&media.animated,
 async at(t:number){
  signal.throwIfAborted();
  const time=options.reverse&&!options.still?Math.max(start,end-t*options.speed-.001):Math.min(end,start+t*options.speed);
  const frame=await media.at(time);
  ctx.clearRect(0,0,width,height);ctx.drawImage(frame,0,0,width,height);
  if(options.person){
   provider??=await personProvider(options.mode,options.quality,options.selected,options.points);
   const mask=await provider.mask(input,time);
   signal.throwIfAborted();
   ctx.save();ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0,width,height);ctx.restore();
  }
  out.clearRect(0,0,width,height);
  out.save();out.translate(width/2,height/2);
  const angle=options.angle*Math.PI/180;
  const fit=Math.min(width/(width*Math.abs(Math.cos(angle))+height*Math.abs(Math.sin(angle))),height/(width*Math.abs(Math.sin(angle))+height*Math.abs(Math.cos(angle))));
  // Reserve room on each side so the outline stays inside the canvas.
  const reserve=2*radius/Math.min(width,height);
  const zoom=fit*options.zoom*Math.max(.05,1-options.padding/100-reserve);
  out.rotate(angle);out.scale(zoom*(options.flip?-1:1),zoom*(options.flipY?-1:1));
  out.filter='brightness('+options.brightness+') contrast('+options.contrast+') saturate('+options.saturation+')';
  out.drawImage(input,-width/2,-height/2);out.restore();
  if(stroke){
   const mask=outlineMask(out.getImageData(0,0,width,height).data,width,height,radius);
   const [r,g,b]=hexColor(options.outlineColor),paint=new ImageData(width,height),px=paint.data;
   for(let i=0,j=0;i<mask.length;i++,j+=4){px[j]=r;px[j+1]=g;px[j+2]=b;px[j+3]=mask[i]}
   stroke.getContext('2d')!.putImageData(paint,0,0);
   out.save();out.globalCompositeOperation='destination-over';out.drawImage(stroke,0,0);out.restore();
  }
  if(options.replace){out.save();out.globalCompositeOperation='destination-over';out.fillStyle=options.color;out.fillRect(0,0,width,height);out.restore()}
  if(options.caption){
   out.font='bold '+options.fontSize+'px sans-serif';out.textAlign='center';out.fillStyle=options.ink;
   out.strokeStyle='black';out.lineWidth=2;out.strokeText(options.caption,width/2,height*.9,width*.92);out.fillText(options.caption,width/2,height*.9,width*.92);
  }
  return output;
 },close(){void provider?.close();provider=undefined;input.width=output.width=1;if(stroke)stroke.width=1}};
}
