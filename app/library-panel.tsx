'use client';
import {useEffect,useState} from 'react';
import {entries,update,remove,type Entry} from '../lib/library';
import {PackExport} from './pack-export';
function Thumb({blob}:{blob:Blob}){const [url,set]=useState('');useEffect(()=>{const u=URL.createObjectURL(blob);queueMicrotask(()=>set(u));return()=>URL.revokeObjectURL(u)},[blob]);return url?<img src={url} width="72" alt=""/>:null}
export function LibraryPanel(){
 const [rows,set]=useState<Entry[]>([]),[query,search]=useState(''),[favorites,fav]=useState(false),[msg,note]=useState('');
 async function refresh(){try{set((await entries()).sort((a,b)=>b.date-a.date))}catch{note('Local storage could not be opened.')}}
 useEffect(()=>{queueMicrotask(()=>void refresh())},[]);
 const visible=rows.filter(r=>(!favorites||r.favorite)&&(r.name+' '+r.pack).toLowerCase().includes(query.toLowerCase()));
 async function zip(){
  try{const {zipSync,strToU8}=await import('fflate');const files:Record<string,Uint8Array>={};
   const list=await Promise.all(visible.map(async(r,i)=>{const file=(i+1)+'.webp';files[file]=new Uint8Array(await r.blob.arrayBuffer());return {file,name:r.name,pack:r.pack,format:r.format}}));
   files['stickers.json']=strToU8(JSON.stringify(list,null,2));const url=URL.createObjectURL(new Blob([new Uint8Array(zipSync(files,{level:0})).buffer],{type:'application/zip'}));
   const a=document.createElement('a');a.href=url;a.download='loopcut-collection.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch{note('Could not export this collection.')}
 }
 return <div className="guide library"><div className="settings library-tools"><label>Search names or packs<input type="search" value={query} onChange={e=>search(e.target.value)}/></label><label className="check"><input type="checkbox" checked={favorites} onChange={e=>fav(e.target.checked)}/> Favorites</label></div>
 {visible.map(r=><article className="library-row" key={r.id}><Thumb blob={r.blob}/><div className="library-fields"><small className="library-format">{r.format}</small><label>Name<input defaultValue={r.name} onBlur={async e=>{await update({...r,name:e.target.value.trim()||r.name});await refresh()}}/></label><label>Collection<input defaultValue={r.pack} onBlur={async e=>{await update({...r,pack:e.target.value.trim()});await refresh()}}/></label>
 <div className="library-actions"><button onClick={async()=>{await update({...r,favorite:!r.favorite});await refresh()}}>{r.favorite?'Unfavorite':'Favorite'}</button><button onClick={async()=>{await remove(r.id);await refresh()}}>Delete</button></div></div></article>)}
 {visible.length?<button className="primary" onClick={zip}>Download collection ZIP</button>:<p>No saved stickers match.</p>}<PackExport rows={rows}/><p role="status">{msg}</p></div>;
}
