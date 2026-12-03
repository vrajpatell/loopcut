'use client';
import {useEffect,useState} from 'react';
import type {Media} from '../lib/media-engine';
type Sample={time:number;image:string;motion:number;pixels:Uint8ClampedArray};
const difference=(a:Uint8ClampedArray,b:Uint8ClampedArray)=>{let sum=0;for(let i=0;i<a.length;i+=4)sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return sum/(a.length*.75)};
export function Timeline({media,seek,queueRef,select}:{media:Media;seek:(t:number)=>void;queueRef:React.RefObject<Promise<void>>;select:(a:number,b:number)=>void}){
 const [samples,set]=useState<Sample[]>([]),[error,note]=useState('');
 useEffect(()=>{
  let active=true;
  const build=async()=>{
   const canvas=document.createElement('canvas');canvas.width=64;canvas.height=Math.max(1,Math.round(64*media.height/media.width));canvas.height=Math.min(canvas.height,96);
   const ctx=canvas.getContext('2d',{willReadFrequently:true})!,result:Sample[]=[];
   for(let i=0;i<12&&active;i++){
    const time=(media.duration-.001)*i/11,frame=await media.at(time);if(!active)return;
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(frame,0,0,canvas.width,canvas.height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    result.push({time,image:canvas.toDataURL(),pixels,motion:i?difference(pixels,result[i-1].pixels):0});
   }
   if(active)set(result);
  };
  queueRef.current=queueRef.current.then(build).catch(()=>{if(active)note('Timeline thumbnails could not be decoded.')});
  return()=>{active=false};
 },[media,queueRef]);
 const peaks=samples.slice(1).sort((a,b)=>b.motion-a.motion).slice(0,3);
 const loop=samples.flatMap((a,i)=>samples.slice(i+1).filter(b=>b.time-a.time>=.25&&b.time-a.time<=10).map(b=>({a,b,score:difference(a.pixels,b.pixels)}))).sort((a,b)=>a.score-b.score)[0];
 return <div className="timeline"><div className="thumbs">{samples.map(s=><button key={s.time} title={'Seek to '+s.time.toFixed(2)+' seconds'} onClick={()=>seek(s.time)}><img alt="" src={s.image}/>{s.time.toFixed(1)}s</button>)}</div>
 {peaks.length>0&&<details><summary>Suggested clips</summary><div className="edit-actions">{peaks.map(s=><button key={s.time} onClick={()=>select(Math.max(0,s.time-1),Math.min(media.duration,s.time+1))}>Motion at {s.time.toFixed(1)}s</button>)}{loop&&<button onClick={()=>select(loop.a.time,loop.b.time)}>Closest loop endpoints</button>}</div></details>}{error&&<p>{error}</p>}</div>;
}
