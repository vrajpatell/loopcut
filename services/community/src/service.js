import {createRemoteJWKSet,jwtVerify} from 'jose';
const issuer='https://oidc.vercel.com/vrajpatell';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
const idPattern=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const json=(value,status=200)=>Response.json(value,{status});
async function productionRequest(request){
  try{
    const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
    if(!token)return false;
    const {payload}=await jwtVerify(token,keys,{issuer,audience:'https://vercel.com/vrajpatell',subject:'owner:vrajpatell:project:loopcut-sticker-studio:environment:production',algorithms:['RS256']});
    return payload.project_id==='prj_h6ntOWMiItnWLNbAygP39ebuqpSH';
  }catch{return false;}
}
export default {async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==='/count' && request.method==='GET'){
    let total=0,page;
    do{
      page=await env.BUCKET.list({prefix:'exports/',limit:1000,cursor:page?.cursor});
      total+=page.objects.length;
    }while(page.truncated);
    return json({count:total});
  }
  const [,kind,id,...rest]=path.split('/');
  if(rest.length || !idPattern.test(id||'') || !['stickers','exports'].includes(kind))return json({error:'Unknown link'},404);
  const key=kind+'/'+id;
  if(request.method==='GET' && kind==='stickers'){
    const file=await env.BUCKET.get(key);
    return file?new Response(file.body,{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}}):json({error:'Sticker not found'},404);
  }
  if(request.method!=='PUT' || !await productionRequest(request))return json({error:'Unauthorized'},403);
  if(kind==='exports'){
    await env.BUCKET.put(key,'',{onlyIf:{etagDoesNotMatch:'*'}});
    return json({ok:true});
  }
  if(request.headers.get('content-type')!=='image/webp')return json({error:'Expected WebP'},415);
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength<20 || bytes.byteLength>2097152)return json({error:'Invalid sticker size'},413);
  const data=new DataView(bytes);
  if(data.getUint32(0)!==0x52494646 || data.getUint32(8)!==0x57454250 || data.getUint32(4,true)!==bytes.byteLength-8)return json({error:'Invalid WebP'},400);
  await env.BUCKET.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'image/webp'}});
  return json({id});
}};
