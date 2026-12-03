import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import type {IncomingMessage} from 'node:http';
import {isIP} from 'node:net';
import ipaddr from 'ipaddr.js';

export function checkDestination(url:URL){
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hostname.endsWith('.')||!url.hostname.includes('.')||isIP(url.hostname)||url.hostname.startsWith('['))throw Error('Use a public HTTPS media URL.');
}
export async function openPublicMedia(url:URL,signal:AbortSignal):Promise<IncomingMessage>{
 checkDestination(url);
 const records=await lookup(url.hostname,{all:true,verbatim:true});
 signal.throwIfAborted();
 if(!records.length||records.some(r=>ipaddr.process(r.address).range()!=='unicast'))throw Error('This media host is unavailable.');
 const record=records.find(r=>r.family===4)||records[0];
 return new Promise((resolve,reject)=>{
  const request=get(url,{signal,agent:false,family:record.family,
   // Keep the hostname for TLS verification, connect only to the validated address.
   lookup:(_host,_opts,callback)=>callback(null,record.address,record.family),
   headers:{Accept:'image/*,video/*','Accept-Encoding':'identity'}},resolve);
  request.once('error',reject);
 });
}
const windows=new Map<string,{start:number;count:number}>();
export function allowImport(key:string,now=Date.now()){
 let slot=windows.get(key);
 if(!slot||now-slot.start>=60000){
  if(windows.size>=4096){for(const [k,w] of windows)if(now-w.start>=60000)windows.delete(k);if(windows.size>=4096&&!slot)return false;}
  slot={start:now,count:0};windows.set(key,slot);
 }
 return ++slot.count<=24;
}
