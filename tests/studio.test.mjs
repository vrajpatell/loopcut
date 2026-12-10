import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {inspectSticker} from '../public/validate.mjs';
import {tracker} from '../lib/tracking.ts';
import {allowImport,checkDestination} from '../lib/public-media.ts';

const transparent=await sharp({create:{width:512,height:512,channels:4,background:'#33669988'}}).webp().toBuffer();
test('decode and validate transparent static WebP',async()=>{
 const meta=inspectSticker(transparent);assert.equal(meta.frames,1);
 assert.equal((await sharp(transparent).metadata()).hasAlpha,true);
});
test('reject truncated, oversize, mis-sized and static-as-animation outputs',()=>{
 for(const fn of [()=>inspectSticker(transparent.subarray(0,-1)),()=>inspectSticker(transparent,{maxBytes:20}),()=>inspectSticker(transparent,{width:256}),()=>inspectSticker(transparent,{animated:true})])assert.throws(fn);
});
test('reject an opaque WebP on the WhatsApp preset',async()=>{
 const opaque=await sharp({create:{width:512,height:512,channels:3,background:'#552222'}}).webp().toBuffer();assert.throws(()=>inspectSticker(opaque),/alpha/);
});
test('select and follow one of two same-class subjects',()=>{
 const follow=tracker([{x:.82,y:.55}]),w=40,h=20;
 function frame(dx){const f=new Uint8Array(w*h);for(let y=5;y<16;y++)for(let x=0;x<6;x++){f[y*w+2+x]=15;f[y*w+30+x+dx]=15}return f;}
 const first=follow(frame(0),w,h,true),next=follow(frame(2),w,h,false);
 assert.equal(first.keep[10*w+33],1);assert.equal(next.keep[10*w+3],0);assert.equal(next.keep[10*w+36],1);
 assert.throws(()=>follow(new Uint8Array(w*h),w,h,false),/subject/);
});
test('reject non-public URL forms before any connection',()=>{
 for(const url of ['http://example.com/a','https://localhost/a','https://127.0.0.1/a','https://[::1]/a','https://name@example.com/a','https://example.com:8443/a'])assert.throws(()=>checkDestination(new URL(url)));
 checkDestination(new URL('https://media.giphy.com/a.gif'));
});
test('limit local import windows and allow retry after expiration',()=>{
 for(let i=0;i<24;i++)assert.ok(allowImport('test-window',1000));
 assert.equal(allowImport('test-window',1001),false);assert.ok(allowImport('test-window',62000));
});

import {outlineMask,hexColor} from '../lib/outline.ts';
import {describeWebp} from '../public/validate.mjs';
import {planPack,whatsappFiles,telegramFiles,packFileName} from '../lib/packs.ts';
import {findSharedLink} from '../lib/share.ts';

const frame=color=>sharp({create:{width:512,height:512,channels:4,background:color}}).png().toBuffer();
const animated=await sharp([await frame('#ff000088'),await frame('#0000ff88')],{join:{animated:true}}).webp({delay:[100,100],loop:0}).toBuffer();
const item=(bytes,name='s')=>({name,bytes:new Uint8Array(bytes)});

test('outline grows a subject by the requested radius with a soft edge',()=>{
 const w=41,h=41,rgba=new Uint8Array(w*h*4);rgba[(20*w+20)*4+3]=255;
 const mask=outlineMask(rgba,w,h,6);
 assert.equal(mask[20*w+20],255);assert.equal(mask[20*w+26],255);assert.equal(mask[26*w+20],255);
 assert.equal(mask[20*w+28],0);assert.equal(mask[0],0);
 assert.ok(mask[24*w+24]>0,'diagonal reach is roughly circular');
 assert.equal(outlineMask(rgba,w,h,0).reduce((a,b)=>a+b,0),0);
 assert.deepEqual(hexColor('#ff8000'),[255,128,0]);assert.deepEqual(hexColor('bad'),[255,255,255]);
});
test('read WebP canvas size and animation flag from the header',async()=>{
 assert.deepEqual(describeWebp(transparent),{width:512,height:512,animated:false});
 assert.deepEqual(describeWebp(animated),{width:512,height:512,animated:true});
 const lossy=await sharp({create:{width:300,height:200,channels:3,background:'#123456'}}).webp().toBuffer();
 assert.deepEqual(describeWebp(lossy),{width:300,height:200,animated:false});
 assert.throws(()=>describeWebp(new Uint8Array(40)));
});
test('WhatsApp pack checks count, size, canvas and mixed animation',async()=>{
 const ok=planPack([item(transparent),item(transparent),item(transparent)],'whatsapp',{title:'Cats'});
 assert.equal(ok.ok,true);assert.equal(ok.animated,false);
 assert.match(planPack([item(transparent),item(transparent)],'whatsapp',{title:'Cats'}).problems.join(),/at least 3/);
 assert.match(planPack([item(transparent),item(transparent),item(animated)],'whatsapp',{title:'Cats'}).problems.join(),/mixes 1 animated and 2 static/);
 const small=await sharp({create:{width:256,height:256,channels:4,background:'#33669988'}}).webp().toBuffer();
 assert.match(planPack([item(transparent),item(transparent),item(small,'tiny')],'whatsapp',{title:'Cats'}).problems.join(),/“tiny” is 256 × 256/);
 assert.match(planPack(Array(31).fill(item(transparent)),'whatsapp',{title:'Cats'}).problems.join(),/at most 30/);
 assert.match(planPack([item(transparent),item(transparent),item(transparent)],'whatsapp',{title:'  '}).problems.join(),/title/);
 assert.equal(planPack([item(animated),item(animated),item(animated)],'whatsapp',{title:'Moves'}).animated,true);
});
test('WhatsApp pack archive has metadata, tray and numbered stickers',()=>{
 const files=whatsappFiles({title:' Cats ',author:''},[item(transparent),item(transparent)],new Uint8Array([1]));
 assert.deepEqual(Object.keys(files).sort(),['01.webp','02.webp','author.txt','title.txt','tray.png']);
 assert.equal(new TextDecoder().decode(files['title.txt']),'Cats');assert.equal(new TextDecoder().decode(files['author.txt']),'LoopCut');
 assert.equal(packFileName('My/Pack*','whatsapp'),'My Pack.wastickers');assert.equal(packFileName('Café Cats 😺 / v2','whatsapp'),'Café Cats v2.wastickers');assert.equal(packFileName('','telegram'),'LoopCut pack Telegram.zip');
});
test('Telegram plan turns animated stickers into stills and lists steps',()=>{
 const plan=planPack([item(transparent),item(animated)],'telegram',{title:'Mix'});
 assert.equal(plan.ok,true);assert.deepEqual(plan.stills,[1]);assert.match(plan.notes[0],/still images/);
 const files=telegramFiles({title:'Mix'},[{bytes:new Uint8Array(transparent),ext:'webp'},{bytes:new Uint8Array([1]),ext:'png'}],new Uint8Array([2]));
 assert.deepEqual(Object.keys(files).sort(),['01.webp','02.png','HOW-TO-ADD.txt','icon.png']);
 assert.match(new TextDecoder().decode(files['HOW-TO-ADD.txt']),/@Stickers/);
});
test('find a link in shared url, text or title fields',()=>{
 assert.equal(findSharedLink(null,'Look at this https://x.com/a/status/123?s=20).'),'https://x.com/a/status/123?s=20');
 assert.equal(findSharedLink('https://media.giphy.com/a.gif','ignored https://b.example'),'https://media.giphy.com/a.gif');
 assert.equal(findSharedLink('','no links here',undefined),null);
 assert.equal(findSharedLink('javascript:alert(1)'),null);
});

test('share-target fallback redirects relative to the requesting host',async()=>{
 const {shareFallback:POST,relativeRedirect}=await import('../lib/share.ts');const GET=()=>relativeRedirect('/');
 const form=new FormData();form.set('text','see https://x.com/a/status/42');
 const body=new Request('http://internal:3000/share-target',{method:'POST',body:form});
 const sized=new Request(body.url,{method:'POST',body:await body.arrayBuffer(),headers:{'content-type':body.headers.get('content-type'),'content-length':'200'}});
 const text=await POST(sized);
 assert.equal(text.status,303);assert.equal(text.headers.get('location'),'/?shared=link&url='+encodeURIComponent('https://x.com/a/status/42'));
 const big=await POST(new Request('http://internal:3000/share-target',{method:'POST',body:'x',headers:{'content-length':'999999'}}));
 assert.equal(big.headers.get('location'),'/?shared=retry');
 assert.equal(GET().headers.get('location'),'/');
});

import {planSend,detectPlatform} from '../lib/send.ts';
test('detect the platform that decides how WhatsApp receives stickers',()=>{
 assert.equal(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1'),'ios');
 assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',5,'MacIntel'),'ios','iPad desktop mode');
 assert.equal(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',0,'MacIntel'),'desktop');
 assert.equal(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131 Mobile Safari/537.36'),'android');
 assert.equal(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131'),'desktop');
});
test('send plan uses only routes WhatsApp turns into stickers',()=>{
 const iosMoving=planSend('ios',true);
 assert.equal(iosMoving.holdToCopy,true);assert.equal(iosMoving.copyButton,false,'Safari buttons cannot copy GIF frames');
 assert.match(iosMoving.steps.join(' '),/press and hold.*paste/is);
 const iosStill=planSend('ios',false);assert.equal(iosStill.copyButton,true);assert.equal(iosStill.note,'');
 for(const p of ['android','desktop']){
  const plan=planSend(p,true);
  assert.equal(plan.holdToCopy,false);assert.equal(plan.copyButton,false);
  assert.match(plan.steps.join(' '),/Download the sticker.*Create/s);assert.match(plan.note,/pack/);
  assert.equal(planSend(p,false).note,'');
 }
 assert.match(planSend('android',false).steps[1],/sticker icon/);assert.match(planSend('desktop',false).steps[1],/WhatsApp Web/);
});
