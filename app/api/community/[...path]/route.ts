import {getVercelOidcToken} from '@vercel/oidc';
import {service,validId} from '../../../../lib/community';
type Context={params:Promise<{path:string[]}>};
const fail=(error:string,status:number)=>Response.json({error},{status});
export async function GET(_req:Request,ctx:Context){
  const {path}=await ctx.params;
  const count=path.length===1 && path[0]==='count';
  if(!count && !(path.length===2 && path[0]==='stickers' && validId(path[1])))return fail('Unknown resource',404);
  try{
    const r=await fetch(service+'/'+path.join('/'),{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!r.ok)return fail('Resource unavailable',r.status);
    return new Response(r.body,{headers:{'Content-Type':count?'application/json':'image/webp','Cache-Control':count?'public, s-maxage=30, stale-while-revalidate=60':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
  }catch{return fail('Service temporarily unavailable',503);}
}
export async function POST(req:Request,ctx:Context){
  const {path}=await ctx.params;
  if(path.length!==2 || path[0]!=='exports' || !validId(path[1]))return fail('Invalid sticker ID',400);
  if(req.headers.get('origin')!==new URL(req.url).origin)return fail('Open Loopcut to create stickers',403);
  try{
    const token=await getVercelOidcToken();
    const response=await fetch(service+'/'+path.join('/'),{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},signal:AbortSignal.timeout(12000)});
    if(!response.ok)return fail('Could not save. Please try again.',response.status);
    return Response.json({ok:true});
  }catch{return fail('Could not save. Please try again.',503);}
}
