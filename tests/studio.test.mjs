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
