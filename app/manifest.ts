import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest{
 return {
  id:'/',
  name:'LoopCut Sticker Studio',
  short_name:'LoopCut',
  description:'Turn clips, GIFs and photos into WhatsApp and Telegram stickers in your browser.',
  start_url:'/',
  scope:'/',
  display:'standalone',
  background_color:'#f6f7f2',
  theme_color:'#cbf976',
  categories:['photo','entertainment','utilities'],
  icons:[
   {src:'/icons/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
   {src:'/icons/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
   {src:'/icons/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
  ],
  share_target:{
   action:'/share-target',
   method:'POST',
   enctype:'multipart/form-data',
   params:{title:'title',text:'text',url:'url',files:[{name:'media',accept:['image/*','video/*','.gif','.webp','.png','.jpg','.jpeg','.mp4','.mov','.webm']}]}
  }
 };
}
