// X's embed uses a numeric token, but the post ID in URLs and comparisons must
// remain a string: current snowflake IDs exceed JavaScript's integer precision.
type Variant = {url?:string;src?:string;type?:string;content_type?:string;bitrate?:number};
type Attachment = {type?:string;video_info?:{variants?:Variant[]}};
type Embed = {id_str?:string;mediaDetails?:Attachment[];video?:{variants?:Variant[]};quoted_tweet?:Embed};
type MirrorPost = {id?:string;media?:{videos?:{url?:string;variants?:Variant[]}[]};quote?:MirrorPost};
export type Lookup = {url:string} | {error:string;status:number};
const lookupFailed = 'X’s video services could not load this post. Try again or upload the clip.';
const noClip = 'This post has no downloadable video or GIF. Choose a post with a clip.';

export function trustedVideo(value?:string) {
  if(!value)return;
  try {
    const url=new URL(value);
    if(url.origin==='https://video.twimg.com' && !url.username && !url.password && /\.mp4$/i.test(url.pathname))return url.href;
  } catch { /* Ignore invalid media entries. */ }
}
function chooseMp4(variants:Variant[] = []) {
  const ordered=variants.filter(v=>(v.content_type||v.type)==='video/mp4')
    .sort((a,b)=>(a.bitrate||0)-(b.bitrate||0));
  // A moderate rendition keeps the input small and preserves detail at 512px.
  const preferred=ordered.find(v=>(v.bitrate||0)>=800000);
  for(const v of preferred?[preferred,...ordered]:ordered){
    const url=trustedVideo(v.url||v.src);
    if(url)return url;
  }
}
function embedVideo(post:Embed) {
  for(const attachment of post.mediaDetails||[]){
    const url=chooseMp4(attachment.video_info?.variants);
    if(url)return url;
  }
  return chooseMp4(post.video?.variants);
}
async function json<T>(url:string):Promise<T|undefined> {
  try {
    const response=await fetch(url,{headers:{Accept:'application/json'},credentials:'omit',signal:AbortSignal.timeout(7500)});
    if(response.ok)return await response.json() as T;
  } catch { /* A provider outage can be retried through the other source. */ }
}
export async function lookupXVideo(id:string):Promise<Lookup> {
  if(!/^\d{1,22}$/.test(id))return {status:400,error:'Enter a complete link to an X post.'};
  const token=((Number(id)/1e15)*Math.PI).toString(36).replace(/(0+|\.)/g,'');
  const embed=await json<Embed>('https://cdn.syndication.twimg.com/tweet-result?id='+id+'&lang=en&token='+token);
  const knownPost=embed?.id_str===id;
  if(knownPost){
    const url=embedVideo(embed) || (embed.quoted_tweet && embedVideo(embed.quoted_tweet));
    if(url)return {url};
  }
  const mirror=await json<{tweet?:MirrorPost}>('https://api.fxtwitter.com/i/status/'+id);
  const tweet=mirror?.tweet;
  if(tweet?.id===id){
    for(const item of [tweet,tweet.quote]){
      for(const video of item?.media?.videos||[]){
        const url=chooseMp4(video.variants)||trustedVideo(video.url);
        if(url)return {url};
      }
    }
  }
  return knownPost||tweet?.id===id?{status:422,error:noClip}:{status:503,error:lookupFailed};
}
export async function importXPost(id:string):Promise<string>{
  // Prefer same-origin resolution on devices that restrict cross-site requests.
  let serverResult:Lookup|undefined;
  try {
    const response=await fetch('/api/source?post='+encodeURIComponent(id),{signal:AbortSignal.timeout(17000),cache:'no-store'});
    const data=await response.json() as {url?:string;error?:string};
    if(response.ok){
      const url=trustedVideo(data.url);
      if(url)return url;
    }else if(response.status===422 || response.status===400){
      serverResult={status:response.status,error:data.error||lookupFailed};
    }
  }catch{ /* Try the public embed directly if the relay is unreachable. */ }
  if(serverResult && 'error' in serverResult)throw Error(serverResult.error);
  const result=await lookupXVideo(id);
  if('url' in result)return result.url;
  throw Error(result.error);
}
