import {Readable} from 'node:stream';
import {lookupXVideo} from '../../../lib/x-video';
import {allowImport,openPublicMedia} from '../../../lib/public-media';
export const runtime='nodejs';
const reply=(error:string,status:number)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
const MAX_BYTES=32*1024*1024;
export async function GET(request:Request){
 const key=process.env.VERCEL?request.headers.get('x-vercel-forwarded-for')?.split(',')[0]||'shared':'local';
 if(!allowImport(key))return reply('Too many imports. Retry in a minute.',429);
 const query=new URL(request.url).searchParams,id=query.get('post');
 try{
  if(id!==null){
   const result=await lookupXVideo(id);
   return 'error' in result?reply(result.error,result.status):Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }
  let url=new URL(query.get('url')||'');
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(25000)]);
  for(let hop=0;hop<4;hop++){
   const response=await openPublicMedia(url,signal);
   const status=response.statusCode||500;
   if(status>=300&&status<400&&response.headers.location){response.destroy();url=new URL(response.headers.location,url);continue;}
   if(status<200||status>=300){response.destroy();return reply('The media host could not provide this file.',422);}
   const type=(response.headers['content-type']||'').split(';')[0].trim();
   if(!/^(?:video\/(?:mp4|quicktime|webm)|image\/(?:gif|webp|png|jpeg)|application\/octet-stream)$/.test(type)){response.destroy();return reply('This URL must point to a supported media file.',422)}
   if(Number(response.headers['content-length'])>MAX_BYTES){response.destroy();return reply('Choose a file under 32 MB.',413)}
   let bytes=0;
   const body=(Readable.toWeb(response) as ReadableStream<Uint8Array>).pipeThrough(new TransformStream({transform(chunk,controller){bytes+=chunk.length;if(bytes>MAX_BYTES){response.destroy();throw Error('File too large')}controller.enqueue(chunk)}}));
   return new Response(body,{headers:{'Content-Type':type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }
  return reply('Too many redirects.',422);
 }catch{return reply('Use an accessible public HTTPS media file, or upload from your device.',422)}
}
