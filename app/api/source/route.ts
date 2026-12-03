import {lookupXVideo} from '../../../lib/x-video';
const cdns = ['video.twimg.com','pbs.twimg.com','media.giphy.com','i.giphy.com','media.tenor.com'];
const allowed = (host: string) => cdns.includes(host) || /^media[0-9]+\.giphy\.com$/.test(host);
const reply = (error: string, status = 400) => Response.json({error}, {status});
const MAX_BYTES = 32 * 1024 * 1024;
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = query.get('post');
  try {
    if (id !== null) {
      const result=await lookupXVideo(id);
      if('error' in result)return Response.json({error:result.error},{status:result.status,headers:{'Cache-Control':'no-store'}});
      return Response.json(result,{headers:{'Cache-Control':'no-store'}});
    }
    let url = new URL(query.get('url') || '');
    for(let hop=0;hop<4;hop++) {
      if(url.protocol!=='https:' || url.port || url.username || url.password || !allowed(url.hostname)) return reply('This media host does not support importing. Upload the file instead.');
      const response = await fetch(url.href, {redirect:'manual',cache:'no-store', signal:AbortSignal.timeout(25000)});
      if(response.status>=300 && response.status<400 && response.headers.has('location')) {url = new URL(response.headers.get('location')!,url);continue;}
      if(!response.ok || !response.body) return reply('The media host could not provide this file.',422);
      const type = (response.headers.get('content-type')||'application/octet-stream').split(';')[0];
      if (!/^(video\/|image\/(gif|webp|png|jpeg)|application\/octet-stream)/.test(type)) return reply('This link does not point to a video or GIF.',422);
      if(Number(response.headers.get('content-length'))>MAX_BYTES) return reply('Choose a file under 32 MB.',413);
      let bytes=0;
      const limited = new TransformStream({transform(chunk,controller){bytes+=chunk.byteLength;if(bytes>MAX_BYTES)throw Error('File too large');controller.enqueue(chunk);}});
      return new Response(response.body.pipeThrough(limited),{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
    }
    return reply('The media link redirects too many times.',422);
  } catch {return reply('The media service could not be reached. Try again or upload your file.',502);}
}
