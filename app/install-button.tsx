'use client';
import {useEffect,useState} from 'react';
import {Download} from 'lucide-react';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
// Shown only when the browser offers installation (Chromium on Android and desktop).
export function InstallButton(){
 const [offer,setOffer]=useState<InstallEvent|null>(null);
 useEffect(()=>{
  const keep=(e:Event)=>{e.preventDefault();setOffer(e as InstallEvent)};
  const done=()=>setOffer(null);
  window.addEventListener('beforeinstallprompt',keep);window.addEventListener('appinstalled',done);
  return()=>{window.removeEventListener('beforeinstallprompt',keep);window.removeEventListener('appinstalled',done)};
 },[]);
 if(!offer)return null;
 return <button className="help install" title="Install LoopCut to share clips straight into it" onClick={async()=>{await offer.prompt();await offer.userChoice.catch(()=>null);setOffer(null)}}><Download/> <span>Install app</span></button>;
}
