export type Point={x:number;y:number};
type Region=Point&{label:number;area:number;id:number};
export function tracker(points:Point[]){
 let anchors:Region[]=[];
 return (labels:Uint8Array,w:number,h:number,reset:boolean)=>{
  const regions:Region[]=[],ids=new Int32Array(labels.length),queue=new Int32Array(labels.length);
  for(let start=0;start<labels.length;start++){
   if(!labels[start]||ids[start])continue;
   const id=regions.length+1,label=labels[start];
   let head=0,tail=1,sumX=0,sumY=0;queue[0]=start;ids[start]=id;
   const visit=(i:number)=>{if(i>=0&&i<labels.length&&!ids[i]&&labels[i]===label){ids[i]=id;queue[tail++]=i}};
   while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);sumX+=x;sumY+=y;
    if(x)visit(i-1);if(x+1<w)visit(i+1);visit(i-w);visit(i+w);
   }
   regions.push({id,label,area:tail,x:sumX/tail/w,y:sumY/tail/h});
  }
  const choices=regions.filter(r=>r.area>labels.length*.001);
  if(!choices.length)throw Error('No recognized subject in this frame. Change the selection or keep the background.');
  let picked:Region[]=[];
  if(!anchors.length||reset){
   if(points.length){picked=points.map(p=>regions[ids[Math.min(h-1,Math.floor(p.y*h))*w+Math.min(w-1,Math.floor(p.x*w))]-1]);
    if(picked.some(r=>!r))throw Error('Tap inside a recognized subject on the original frame.');}
   else picked=[choices.reduce((a,b)=>a.area>b.area?a:b)];
  }else{
   for(const a of anchors){
    const distance=(r:Region)=>Math.hypot(r.x-a.x,r.y-a.y)+.05*Math.abs(Math.log(r.area/a.area));
    const next=choices.filter(r=>r.label===a.label&&!picked.some(p=>p.id===r.id)).sort((l,r)=>distance(l)-distance(r))[0];
    if(!next||distance(next)>.38)throw Error('Subject tracking lost confidence. Shorten the selection or keep the original background.');
    picked.push(next);
   }
  }
  anchors=[...new Map(picked.map(r=>[r.id,r])).values()];
  const selected=new Set(anchors.map(r=>r.id));
  return {keep:Uint8Array.from(ids,id=>Number(selected.has(id))),labels:new Set(anchors.map(r=>r.label))};
 };
}
