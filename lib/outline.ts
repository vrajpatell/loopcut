// Die-cut sticker outline. Grows the visible subject by `radius` pixels with a
// two-pass 3-4 chamfer distance transform, which runs in linear time and is
// fast enough to apply to every preview and export frame.
export function outlineMask(rgba:ArrayLike<number>,width:number,height:number,radius:number):Uint8ClampedArray{
 const size=width*height,out=new Uint8ClampedArray(size);
 if(radius<=0||!size)return out;
 const far=1<<29,limit=Math.ceil((radius+1)*3),d=new Int32Array(size);
 for(let i=0;i<size;i++)d[i]=rgba[i*4+3]>=128?0:far;
 // Forward pass: left, upper-left, up, upper-right.
 for(let y=0;y<height;y++){
  const row=y*width;
  for(let x=0;x<width;x++){
   const i=row+x;let v=d[i];if(!v)continue;
   if(x>0&&d[i-1]+3<v)v=d[i-1]+3;
   if(y>0){
    const up=i-width;
    if(d[up]+3<v)v=d[up]+3;
    if(x>0&&d[up-1]+4<v)v=d[up-1]+4;
    if(x+1<width&&d[up+1]+4<v)v=d[up+1]+4;
   }
   d[i]=v;
  }
 }
 // Backward pass: right, lower-right, down, lower-left.
 for(let y=height-1;y>=0;y--){
  const row=y*width;
  for(let x=width-1;x>=0;x--){
   const i=row+x;let v=d[i];if(!v)continue;
   if(x+1<width&&d[i+1]+3<v)v=d[i+1]+3;
   if(y+1<height){
    const down=i+width;
    if(d[down]+3<v)v=d[down]+3;
    if(x+1<width&&d[down+1]+4<v)v=d[down+1]+4;
    if(x>0&&d[down-1]+4<v)v=d[down-1]+4;
   }
   d[i]=v;
  }
 }
 // One-pixel anti-aliased edge at the outer boundary.
 for(let i=0;i<size;i++){
  const v=d[i];
  if(v>=limit)continue;
  const coverage=radius+1-v/3;
  out[i]=coverage>=1?255:coverage*255;
 }
 return out;
}

export function hexColor(hex:string):[number,number,number]{
 const m=/^#?([0-9a-f]{6})$/i.exec(hex);
 const n=m?parseInt(m[1],16):0xffffff;
 return [n>>16&255,n>>8&255,n&255];
}
