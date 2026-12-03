export type Media={width:number;height:number;duration:number;animated:boolean;kind:string;at:(sec:number)=>CanvasImageSource|Promise<CanvasImageSource>;close:()=>void};
export type Engine={clipboardGif:(blob:Blob,signal:AbortSignal)=>Promise<Blob>} & {openMedia:(b:Blob)=>Promise<Media>;fromLink:(s:string,resolve:(id:string)=>Promise<string>)=>Promise<Blob>;fetchMedia:(s:string)=>Promise<Blob>;draw:(c:CanvasRenderingContext2D,m:Media,f:CanvasImageSource,fit:string)=>void;exportSticker:(m:Media,s:number,e:number,f:string,p:(label:string,n?:number)=>void,side:number,budget:number,width?:number,height?:number,whatsapp?:boolean)=>Promise<Blob>};
declare global {interface Window {LoopcutEngine:Engine}}
let enginePromise:Promise<Engine>|undefined;
export function engine():Promise<Engine>{
 if(!enginePromise)enginePromise=new Promise<Engine>((resolve,reject)=>{
   const script=document.createElement('script');script.type='module';script.src='/media.js?v=20';
   script.onload=()=>resolve(window.LoopcutEngine);
   script.onerror=()=>{enginePromise=undefined;script.remove();reject(Error('Could not load the converter. Refresh and try again.'));};
   document.head.appendChild(script);
 });
 return enginePromise;
}
