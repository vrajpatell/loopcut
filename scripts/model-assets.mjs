import {cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dest = 'public/person-model';
await mkdir(dest, {recursive:true});
await cp('node_modules/@mediapipe/tasks-vision/wasm', dest+'/wasm', {recursive:true});
const assets = [
 ['deeplab', 'deeplab_v3/float32/1/deeplab_v3', 'ff36e24d40547fe9e645e2f4e8745d1876d6e38b332d39a82f0bf0f5d1d561b3'],
 ['selfie', 'selfie_segmenter/float16/1/selfie_segmenter', '191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b']
];
for (const [name, remote, digest] of assets) {
 const file = dest+'/'+name+'.tflite';
 const matches = bytes => createHash('sha256').update(bytes).digest('hex') === digest;
 const cached = await readFile(file).catch(()=>null);
 if (cached && matches(cached)) continue;
 const response = await fetch('https://storage.googleapis.com/mediapipe-models/image_segmenter/'+remote+'.tflite', {signal:AbortSignal.timeout(60000)});
 if (!response.ok) throw Error('Model download failed for '+name);
 const bytes = Buffer.from(await response.arrayBuffer());
 if (!matches(bytes)) throw Error('Unexpected model checksum for '+name);
 await writeFile(file,bytes);
}
