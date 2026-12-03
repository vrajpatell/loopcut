import type {ImageSegmenter} from '@mediapipe/tasks-vision';

import {tracker,type Point} from './tracking';
export type SubjectMode = 'all'|'main'|'person'|'animals'|'objects'|'selected'|'tap';
export interface SegmentationProvider {
 mask(image:HTMLCanvasElement, time:number):Promise<HTMLCanvasElement>;
 close():void;
}
export const classes = ['Background','Plane','Bicycle','Bird','Boat','Bottle','Bus','Car','Cat','Chair','Cow','Table','Dog','Horse','Motorcycle','Person','Plant','Sheep','Sofa','Train','TV'];
const animals = new Set([3,8,10,12,13,17]);
let files:ReturnType<typeof import('@mediapipe/tasks-vision').FilesetResolver.forVisionTasks>|undefined;
export async function personProvider(mode:SubjectMode, quality:string, selected:number[],points:Point[]):Promise<SegmentationProvider>{
 const {FilesetResolver,ImageSegmenter:Segmenter}=await import('@mediapipe/tasks-vision');
 files??=FilesetResolver.forVisionTasks('/person-model/wasm').catch(error=>{files=undefined;throw error});
 const selfie=mode==='person';
 const useConfidence=quality!=='Fast'||selfie;
 let model:ImageSegmenter;
 try {
  model=await Segmenter.createFromOptions(await files,{baseOptions:{modelAssetPath:'/person-model/'+(selfie?'selfie':'deeplab')+'.tflite',delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:!selfie,outputConfidenceMasks:useConfidence});
 }catch{throw Error('The AI model could not start on this device. Retry or choose Original background.')}
 const canvas=document.createElement('canvas');
 const follow=tracker(points);
 let oldLabels:Uint8Array|undefined;
 let previous:Uint8ClampedArray|undefined, lastTime=-1, activeClass=0;
 return {async mask(image,time){
  const result=model.segment(image);
  try {
   const labels=result.categoryMask?.getAsUint8Array();
   const probabilities=result.confidenceMasks;
   const basis=result.categoryMask||probabilities?.[0];
   if(!basis)throw Error('No segmentation mask was returned.');
   const {width,height}=basis;
   const counts=new Uint32Array(classes.length);
   if(labels)for(const id of labels)counts[id]++;
   const leader=counts.slice(1).indexOf(Math.max(...counts.slice(1)))+1;
   const sequential=previous&&time>lastTime&&time-lastTime<.55;
   if(!sequential||!counts[activeClass]||counts[leader]>counts[activeClass]*2)activeClass=leader;
   let sceneChange=0;
   if(labels&&oldLabels){for(let i=0;i<labels.length;i++)if(labels[i]!==oldLabels[i])sceneChange++;sceneChange/=labels.length;}
   const tracked=(mode==='main'||mode==='tap')&&labels?follow(labels,width,height,!sequential||sceneChange>.55):undefined;
   oldLabels=labels?.slice();
   const keep=(id:number)=>id>0&&(tracked?.labels.has(id)||mode==='all'||(mode==='main'&&id===activeClass)||(mode==='animals'&&animals.has(id))||(mode==='objects'&&id!==15&&!animals.has(id))||(mode==='selected'&&selected.includes(id)));
   const accepted=classes.map((_,i)=>keep(i));
   const confidence=selfie?[probabilities![probabilities!.length-1].getAsFloat32Array()]:
     probabilities?.flatMap((mask,i)=>accepted[i]?[mask.getAsFloat32Array()]:[])||[];
   const alpha=new Uint8ClampedArray(width*height);
   let coverage=0,change=0;
   for(let i=0;i<alpha.length;i++){
    const p=confidence.length?confidence.reduce((sum,field)=>sum+field[i],0):Number(accepted[labels?.[i]??0]);
    alpha[i]=tracked&&!tracked.keep[i]?0:255*Math.max(0,Math.min(1,(p-.2)/.6));coverage+=alpha[i];
    if(sequential)change+=Math.abs(alpha[i]-previous![i]);
   }
   if(coverage<alpha.length*.5)throw Error('No confident subject in this frame. Change the subject selection or keep the original background.');
   const smooth=quality==='High quality'&&sequential&&change/alpha.length<30&&sceneChange<.2;
   const pixels=new ImageData(width,height);
   for(let i=0;i<alpha.length;i++){
    if(smooth&&Math.abs(alpha[i]-previous![i])<65)alpha[i]=.8*alpha[i]+.2*previous![i];
    pixels.data[4*i+3]=alpha[i];
   }
   previous=alpha;lastTime=time;
   canvas.width=width;canvas.height=height;
   canvas.getContext('2d')!.putImageData(pixels,0,0);
   return canvas;
  }finally{result.close()}
 },close(){model.close();canvas.width=1;previous=undefined}};
}
