import Link from 'next/link';
import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {StickerCard} from './sticker-card';
import {validId} from '../../../lib/community';
type Props={params:Promise<{id:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {id}=await params;
  if(!validId(id))return {title:'Sticker unavailable'};
  const image='/api/community/stickers/'+id;
  return {title:'A sticker for you · Loopcut',description:'Download this sticker or turn your own clip into one.',openGraph:{images:[image]},twitter:{card:'summary_large_image',images:[image]}};
}
export default async function Shared({params}:Props){
  const {id}=await params;
  if(!validId(id))notFound();
  return <main className="share-page"><Link className="brand-link brand" href="/"><img src="/favicon.svg" alt=""/>Loopcut.</Link><section className="panel"><div className="panel-head"><h1>A sticker for you</h1></div><StickerCard id={id}/></section></main>;
}
