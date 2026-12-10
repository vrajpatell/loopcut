'use client';
import Link from 'next/link';
import {rememberExport,flushExports} from '../lib/sticker-stats';
import {importXPost} from '../lib/x-video';
import {useState,useEffect,useRef,useMemo,useEffectEvent} from 'react';
import {Sticker,Layers,Link2,Upload,Clapperboard,FolderOpen,BookOpen,Download,Play,Pause,Scan,Plus,Scissors,X,ImagePlay,LoaderCircle,Film,MessageCircle,ChevronRight,RefreshCw} from 'lucide-react';
import {engine,type Media,type Engine} from '../lib/media-engine';
import {ExportActions} from './export-actions';
import {Batch} from './batch';
import {Timeline} from './timeline';
import {EditorControls} from './editor-controls';
import {LibraryPanel} from './library-panel';
import {InstallButton} from './install-button';
import {shareCache,sharedMediaKey} from '../lib/share';
import {editedMedia,defaults,type Edits} from '../lib/editor';
const samples=[{key:'cat',name:'Cool Cat',color:'lilac'},{key:'frog',name:'Coffee Break',color:'mint'},{key:'ghost',name:'Ghost Mode',color:'peach'}];
type Saved={id:string;name:string;blob:Blob;date:number;format:string;side?:number;width?:number;height?:number;url:string};
function Spark({className=''}:{className?:string}){return <svg aria-hidden="true" className={className} viewBox="0 0 44 44"><path d="m22 2 4.3 13.8L40 13l-8.8 10.1L40 32l-14.2-1L22 43l-5.1-12.9L4 32l7.2-10.3L3 14l14 2z" fill="currentColor" stroke="#242522" strokeWidth="2.4" strokeLinejoin="round"/></svg>}
function AppLogo(){return <span className="brand"><img src="/favicon.svg" width="37" height="37" alt=""/><span>Loopcut<span className="brand-dot">.</span></span></span>}
export default function Studio(){
 const [tab,setTab]=useState('link'),[url,setUrl]=useState(''),[sample,setSample]=useState('cat'),[name,setName]=useState('Cool Cat'),[media,setMedia]=useState<Media|null>(null);
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[exportError,setExportError]=useState(''),[editing,setEditing]=useState(false),[playing,setPlaying]=useState(false),[start,setStart]=useState(0),[end,setEnd]=useState(1.2),[position,setPosition]=useState(0);
 const [dialog,setDialog]=useState(''),[result,setResult]=useState<Saved|null>(null),[drag,setDrag]=useState(false);
 const cvs=useRef<HTMLCanvasElement>(null),input=useRef<HTMLInputElement>(null),file=useRef<HTMLInputElement>(null),modal=useRef<HTMLDialogElement>(null),session=useRef(0),source=useRef<Media|null>(null),frameJob=useRef<Promise<void>>(Promise.resolve()),clock=useRef(0),exportUrl=useRef<string|null>(null),lock=useRef(false);
 const [side,setSide]=useState(512),[budget,setBudget]=useState(0),[total,setTotal]=useState<number|null>(null);
 const [studioUrl,setStudioUrl]=useState('');
 const [wa,setWa]=useState(true),[backdrop,setBackdrop]=useState('grid'),[compare,setCompare]=useState(false);
 const [history,setHistory]=useState<Edits[]>([defaults]),[index,setIndex]=useState(0);
 const opts=history[index]||defaults;
 const edit=(v:Edits)=>{if(v.mode==='tap'&&(!v.points.length||opts.mode!=='tap')){setCompare(true);seek(start)}const next=[...history.slice(0,index+1),v].slice(-50);setHistory(next);setIndex(next.length-1);setExportError('')};
 const cancellation=useRef<AbortController|null>(null);
 const preview=useMemo(()=>{
  if(!media)return null;
  const controller=new AbortController();
  return {model:editedMedia(media,{...opts,reverse:false,speed:1},0,media.duration,controller.signal),controller};
 },[media,opts]);
 useEffect(()=>()=>{if(preview){preview.controller.abort();void frameJob.current.finally(()=>preview.model.close())}},[preview]);
 const working=!!busy;
 function dimensions(edge:number){
   if(!media)return {width:edge,height:edge};
   const scale=edge/Math.max(media.width,media.height);
   return {width:Math.max(1,Math.round(media.width*scale)),height:Math.max(1,Math.round(media.height*scale))};
 }
 const {width,height}=wa?{width:512,height:512}:dimensions(side);
 useEffect(()=>{
   let active=true;queueMicrotask(()=>{if(active)setStudioUrl(location.origin)});
   async function update(){try{const r=await fetch('/api/community/count');if(r.ok){const v=await r.json();if(active && Number.isSafeInteger(v.count))setTotal(v.count);}}catch{}}
   void flushExports().then(update);
   const timer=setInterval(update,60000);
   return ()=>{active=false;clearInterval(timer)};
 },[]);
 function releaseMedia(){
   session.current++;cancellation.current?.abort();
   source.current?.close();
   source.current=null;
   if(exportUrl.current)URL.revokeObjectURL(exportUrl.current);
   exportUrl.current=null;
   const canvas=cvs.current;
   canvas?.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);
 }
 function finish(){
   releaseMedia();
   setMedia(null);setResult(null);setUrl('');setName('');setSample('');setPlaying(false);
   setEditing(false);setDialog('');setBusy('');setError('');setExportError('');
   setPosition(0);
 }
 function closeDialog(){if(dialog==='result')finish();else setDialog('');}
 async function load(getBlob:(e:Engine)=>Promise<Blob>,title:string,key='',edit=true){
   if(lock.current)return;const id=++session.current;setPlaying(false);setError('');setExportError('');setBusy('Loading media…');
   try{await frameJob.current;const e=await engine();const m=await e.openMedia(await getBlob(e));if(id!==session.current){m.close();return;}
    source.current?.close();setHistory([defaults]);setIndex(0);setCompare(false);source.current=m;setMedia(m);setName(title);setSample(key);setStart(0);setEnd(Math.min(m.duration,10));clock.current=0;setPosition(0);setEditing(edit);
   }catch(err){if(id===session.current)setError(err instanceof Error?err.message:'Could not open this media.');}finally{if(id===session.current)setBusy('');}
 }
 function loadSample(s:typeof samples[number],edit=true){return load(e=>e.fetchMedia('/art/'+s.key+'.gif'),s.name,s.key,edit);}
 const loadInitial=useEffectEvent(()=>loadSample(samples[0],false));
 const endSession=useEffectEvent(()=>finish());
 const pasteFile=useEffectEvent((f:File)=>upload(f));
 // Media shared from another app arrives through the service worker (public/sw.js).
 const receiveShare=useEffectEvent(async(kind:string,link:string|null)=>{
   if(kind==='link'&&link){setTab('link');setUrl(link);await load(e=>e.fromLink(link,importXPost),'Shared link');return;}
   if(kind==='file'){
     try{
       const cache=await caches.open(shareCache),response=await cache.match(sharedMediaKey);
       await cache.delete(sharedMediaKey);
       if(response){
         let title='Shared media';try{title=decodeURIComponent(response.headers.get('x-file-name')||title)}catch{}
         const blob=await response.blob();setTab('file');await load(async()=>blob,title);return;
       }
     }catch{}
   }
   await loadSample(samples[0],false);
   setError(kind==='file'?'The shared file is no longer available. Share it again or upload it here.':kind==='retry'?'LoopCut was still setting up. Share the file again.':'Nothing to import from that share. Share a post link, video, GIF or image.');
 });
 useEffect(()=>{
   // Older versions stored WebPs here. New sessions use memory only.
   try{indexedDB.deleteDatabase('loopcut-studio');}catch{}
   const params=new URLSearchParams(location.search),shared=params.get('shared');
   if(shared)window.history.replaceState(null,'',location.pathname);
   let mounted=true;queueMicrotask(()=>{if(!mounted)return;if(shared)void receiveShare(shared,params.get('url'));else void loadInitial()});
   const restore=(event:PageTransitionEvent)=>{if(event.persisted)location.reload()};
   window.addEventListener('pagehide',endSession);
   window.addEventListener('pageshow',restore);
   return ()=>{mounted=false;window.removeEventListener('pagehide',endSession);window.removeEventListener('pageshow',restore);releaseMedia()};
 },[]);
 useEffect(()=>{function paste(event:ClipboardEvent){const f=event.clipboardData?.files[0];if(f&&!lock.current&&!working){event.preventDefault();pasteFile(f)}}window.addEventListener('paste',paste);return()=>window.removeEventListener('paste',paste)},[working]);
 useEffect(()=>{if(dialog && !modal.current?.open)modal.current?.showModal();else if(!dialog && modal.current?.open)modal.current.close();},[dialog]);
 const scrubPosition=playing?0:position;
 // Serialize video seeks so playback, scrubbing and export share one decoded frame at a time.
 useEffect(()=>{if(!media || working)return;let live=true;let timer=0;
  const drawFrame=async(t:number)=>{if(!live)return;const e=await engine();if(!live)return;const frame=await (compare||!preview?media:preview.model).at(t);
    if(live && cvs.current)e.draw(cvs.current.getContext('2d')!,media,frame,'fit');};
  const base=clock.current,now=performance.now();
  function tick(){if(!live)return;const t=playing && end>start?start+(((Math.max(0,base-start)+(opts.reverse?-1:1)*(performance.now()-now)*opts.speed/1000)%(end-start)+(end-start))%(end-start)):clock.current;
    frameJob.current=frameJob.current.then(()=>drawFrame(t)).catch(err=>{if(live){setPlaying(false);setExportError(err instanceof Error?err.message:'Preview could not decode this frame.');}});
    frameJob.current.then(()=>{if(live && playing){clock.current=t;setPosition(t);timer=window.setTimeout(tick,64);}});
  }tick();return ()=>{live=false;clearTimeout(timer)};
 },[media,preview,compare,wa,playing,side,start,end,working,scrubPosition,opts.reverse,opts.speed]);
 function seek(t:number){setPlaying(false);clock.current=t;setPosition(t);}
 function upload(f?:File){if(f)void load(async()=>f,f.name);}
 async function doExport(){if(!media || working || lock.current)return;lock.current=true;setPlaying(false);setExportError('');setBusy('Creating sticker…');const exportSession=session.current;
   const controller=new AbortController();cancellation.current=controller;
   const model=editedMedia(media,opts,opts.still?position:start,end,controller.signal);
   try{if(opts.person&&opts.mode==='tap'&&!opts.points.length)throw Error('Tap a subject in the original preview first.');await frameJob.current;setBusy(opts.person?'Loading AI model…':'Applying effects…');
     const blob=await (await engine()).exportSticker(model,0,model.duration,'fit',(label,n)=>{controller.signal.throwIfAborted();if(exportSession===session.current)setBusy(n===undefined?label:label+' '+n+'%')},wa?512:side,wa?0:budget,width,height,wa);
     controller.signal.throwIfAborted();
     if(exportSession!==session.current)return;
     const format=(wa?"512 × 512 · ":"")+ (model.animated?"Animated WebP":"Static WebP");const row={format,id:crypto.randomUUID(),name,blob,side,width,height,date:Date.now()};void rememberExport(row.id).then(()=>setTotal(t=>t===null?null:t+1)).catch(()=>{});const objectUrl=URL.createObjectURL(blob);
     exportUrl.current=objectUrl;setResult({...row,url:objectUrl});
     source.current?.close();source.current=null;setMedia(null);setUrl('');setPlaying(false);
     if(cvs.current)cvs.current.width=cvs.current.width;
     setDialog('result');
   }catch(err){if(exportSession===session.current)setExportError(controller.signal.aborted?'Export cancelled. Your edits are ready to retry.':err instanceof Error?err.message:'Export failed.');}finally{model.close();cancellation.current=null;lock.current=false;setBusy('');}
 }
 const duration=end-start;
 return <><header className="site-head"><div className="head-inner"><Link className="brand-link" href="/" aria-label="Loopcut home"><AppLogo/></Link><nav aria-label="Main navigation"><button className={!dialog||dialog==='result'?'nav active':'nav'} onClick={()=>setDialog('')}><Sticker/>Sticker studio</button><button className="nav" onClick={()=>setDialog('saved')}><FolderOpen/>My library</button></nav><InstallButton/><button className="help" onClick={()=>setDialog('help')}><BookOpen/> <span>Quick guide</span></button></div></header>
 <main><section className="intro"><div><h1>Sticker Studio<Spark className="heading-spark"/></h1><p>Turn your favorite clips and GIFs into stickers for your chats.</p></div></section>
 <div className="workspace"><section className="panel source-panel"><div className="panel-head"><span className="icon-box green"><Clapperboard/></span><h2>Add media</h2></div>
 <div className="source-body"><div className="tabs"><button className={tab==='link'?'chosen':''} onClick={()=>setTab('link')}><Link2/>Paste link</button><button className={tab==='file'?'chosen':''} onClick={()=>setTab('file')}><Upload/>Upload file</button></div>
 {tab==='link'?<form onSubmit={ev=>{ev.preventDefault();if(!url.trim()){setError('Paste a video or GIF link to get started.');input.current?.focus();return;}void load(e=>e.fromLink(url.trim(),importXPost),'Linked clip');}}><label className="field-label" htmlFor="clip-url">Media link</label><div className="input-wrap"><Link2/><input ref={input} id="clip-url" type="text" inputMode="url" autoComplete="off" placeholder="Paste an X, video, or GIF link…" value={url} onChange={e=>{setUrl(e.target.value);setError('')}}/></div><div className="formats"><span><b className="x-logo">𝕏</b> Twitter / X</span><span><Film/>Video</span><span><b className="gif-icon">GIF</b> GIF</span></div><button disabled={working} className="primary lime" type="submit">{busy.startsWith('Loading')?<LoaderCircle className="spin"/>:<Plus/>}Load media</button></form>:
 <div className="upload-area"><label className="field-label">Upload from your device</label><input className="sr" ref={file} type="file" accept="image/gif,video/*,image/png,image/jpeg" disabled={working} onChange={e=>{upload(e.target.files?.[0]);e.target.value=''}}/><button disabled={working} className={'drop'+(drag?' over':'')} onClick={()=>file.current?.click()} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);upload(e.dataTransfer.files[0]);}}><Upload/><strong>Choose a file or drop it here</strong><small>Image, video or GIF · Up to 32 MB</small></button></div>}
 <Batch options={opts}/>{error && <p className="error" role="alert">{error}</p>}
 <div className="samples"><div className="subhead"><ImagePlay/><h3>Try a sample</h3></div><p>Pick a clip to explore the studio.</p><div className="sample-grid">{samples.map(s=><button disabled={working} key={s.key} onClick={()=>loadSample(s)} className={'sample '+(sample===s.key?'selected':'')} aria-label={'Load '+s.name+' sample'}><span className={'tile '+s.color}><img src={'/art/'+s.key+'.png'} alt=""/><i><Play size={10} fill="currentColor"/></i></span><span className="sample-name">{s.name}</span></button>)}</div></div>
 </div></section>
 <section className="panel preview-panel"><div className="panel-head"><span className="icon-box purple"><Sticker/></span><h2>Sticker preview</h2></div>
 <div className="preview-content"><div data-backdrop={backdrop} className={'stage '+(sample?'sample-stage':'')}><div className="stage-label"><span/> {sample?'SAMPLE':'PREVIEW'}</div><i className="crop tl"/><i className="crop tr"/><i className="crop bl"/><i className="crop br"/>{sample&&<><Spark className="stage-spark one"/><svg className="stage-spark two" aria-hidden="true" viewBox="0 0 25 27"><path d="M12 2q0 10 11 11Q13 15 12 25 11 15 2 14 11 11 12 2Z" fill="#fff1aa" stroke="#242522" strokeWidth="2"/></svg><span className="stage-dash">⌁</span></>}
 <div className="art-area"><canvas ref={cvs} onClick={e=>{
 if(!media||working||!opts.person||opts.mode!=='tap'||!compare)return;
 const box=e.currentTarget.getBoundingClientRect();
 const cssScale=Math.min(box.width/width,box.height/height),cw=width*cssScale,ch=height*cssScale;
 const fit=Math.min(cw/media.width,ch/media.height),iw=media.width*fit,ih=media.height*fit;
 const x=(e.clientX-box.left-(box.width-iw)/2)/iw,y=(e.clientY-box.top-(box.height-ih)/2)/ih;
 if(x>=0&&x<1&&y>=0&&y<1)edit({...opts,points:[...opts.points,{x,y}]});
 }} width={width} height={height} aria-label={name+' sticker preview'} style={{display:media?'block':'none'}}/>{!media&&sample==='cat'&&<img src="/art/cat.png" alt="Cool Cat sticker preview"/>}</div><span className="stage-size"><Scan size={12}/>{width} × {height}</span>
 </div><div className="playback"><button className="play" aria-label={playing?'Pause preview':'Play preview'} disabled={working||!media?.animated||opts.still} onClick={()=>setPlaying(p=>!p)}>{playing?<Pause size={14} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}</button><input aria-label="Preview position" type="range" min={start} max={end||1} step=".01" value={position} disabled={working||!media?.animated} onChange={e=>seek(Number(e.target.value))}/><span className="time">{duration.toFixed(1)}s</span><span className="loop-icon" title="Looping preview"><RefreshCw size={15}/></span></div>
 {editing&&media?.animated&&!working&&<Timeline key={session.current} media={media} queueRef={frameJob} seek={seek} select={(a,b)=>{setStart(a);setEnd(b);seek(a)}}/>}
 {editing && media && <div className="edit"><div className="edit-title"><Scissors size={15}/><strong>Clip settings</strong><span>{media.kind}</span></div><div className="settings">{media.animated&&<><label>Start (s)<input type="number" step=".01" min="0" max={Math.max(0,media.duration-.04)} value={start} disabled={working} onChange={ev=>{const s=Math.max(0,Math.min(Math.max(0,media.duration-.04),+ev.target.value));setStart(s);setEnd(Math.min(media.duration,s+10,Math.max(s+.04,end)));seek(s);}}/></label><label>End (s)<input type="number" min={start+.04} step=".01" max={Math.min(media.duration,start+10)} value={end} disabled={working} onChange={ev=>{setEnd(Math.min(media.duration,start+10,Math.max(start+.04,+ev.target.value)));seek(start);}}/></label></>}</div></div>}
 {media&&<fieldset disabled={working} className="editor-box"><EditorControls value={opts} change={edit} undo={()=>setIndex(i=>Math.max(0,i-1))} redo={()=>setIndex(i=>Math.min(history.length-1,i+1))} canUndo={index>0} canRedo={index<history.length-1} animated={media.animated}/>
 <div className="settings"><label>Preview background<select value={backdrop} onChange={e=>setBackdrop(e.target.value)}>{['grid','white','dark','chat'].map(v=><option key={v}>{v}</option>)}</select></label><label className="check"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/>Preview original</label></div></fieldset>}
 <div className="settings"><label>Export canvas<select value={wa?'wa':'custom'} disabled={working} onChange={e=>setWa(e.target.value==='wa')}><option value="wa">WhatsApp · 512 × 512</option><option value="custom">Custom WebP</option></select></label></div>
 {!wa&&<div className="settings export-settings"><label>Longest edge<select value={side} disabled={working} onChange={e=>setSide(+e.target.value)}>{[256,384,512,768,1024].map(n=><option key={n} value={n}>{n} px</option>)}</select></label><label>File limit<select value={budget} disabled={working} onChange={e=>setBudget(+e.target.value)}><option value={0}>Automatic</option><option value={250000}>250 KB</option><option value={1000000}>1 MB</option><option value={2000000}>2 MB</option></select></label></div>
 }<p className="size-note">The WebP keeps your clip’s proportions.</p>
 <button className="primary black" disabled={working||!media} onClick={doExport}>{working && !busy.startsWith('Loading')?<LoaderCircle className="spin"/>:<Sticker/>}{working && !busy.startsWith('Loading')?busy:'Create sticker'}</button>{cancellation.current&&working&&<button className="help" onClick={()=>cancellation.current?.abort()}>Cancel export</button>}{exportError&&<p className="error" role="alert">{exportError}</p>}
 </div></section></div>
 <p className="size-note">Your clip is released after export. Close the preview or this tab to clear your working sticker.</p><footer><Link href="/guide">Guide and privacy</Link><span><span className="foot-mark">✳</span> Loopcut Studio</span><span>{total===null?'Sticker Studio':total.toLocaleString()+' stickers created worldwide'}</span><a target="_blank" rel="noopener noreferrer" href={'https://twitter.com/intent/tweet?text='+encodeURIComponent('Turn X clips and GIFs into stickers with Loopcut.')+'&url='+encodeURIComponent(studioUrl)}>Share studio on X</a></footer></main>
 <dialog ref={modal} data-kind={dialog||undefined} onCancel={closeDialog} onClick={e=>{if(e.target===modal.current)closeDialog()}} aria-labelledby="dialog-title"><div className="dialog-head"><h2 id="dialog-title">{dialog==='saved'?'My stickers':dialog==='result'?'Your sticker is ready':'Quick guide'}</h2><button onClick={closeDialog} aria-label="Close dialog"><X/></button></div>
 {dialog==='saved'&&<LibraryPanel/>}
 {dialog==='help'&&<div className="guide"><ol><li>Paste a public X, video, or GIF link and tap <b>Load media</b>, or upload a video or GIF.</li><li>Trim your clip and tap <b>Create sticker</b>.</li><li>Download or share your validated WebP. Copy options depend on your browser. WhatsApp controls how pasted media appears.</li></ol></div>}
 {dialog==='result'&&result&&<div className="result"><ExportActions key={result.id} blob={result.blob} url={result.url} name={result.name} format={result.format}/></div>}
 </dialog></>
}
