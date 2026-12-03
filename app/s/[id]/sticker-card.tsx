'use client';
import {CopySticker} from '../../copy-sticker';
export function StickerCard({id}:{id:string}){
 return <div className="preview-content"><CopySticker source={'/api/community/stickers/'+id} name="Shared sticker"/>
 <a className="primary black" href="/">Make your own sticker</a></div>;
}
