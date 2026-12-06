import {findSharedLink} from '../../lib/share';
// Normally the service worker answers share-target POSTs so shared files stay
// on the device. This fallback runs only before the worker is active. It reads
// small text-only shares and never stores or forwards file contents.
export async function POST(request:Request){
 let target='/?shared=retry';
 const size=Number(request.headers.get('content-length')||0);
 if(size>0&&size<=65536){
  try{const data=await request.formData();const link=findSharedLink(data.get('url'),data.get('text'),data.get('title'));if(link)target='/?shared=link&url='+encodeURIComponent(link);}catch{}
 }
 return Response.redirect(new URL(target,request.url),303);
}
export function GET(request:Request){return Response.redirect(new URL('/',request.url),303)}
