import type {Metadata,Viewport} from 'next';
import {ServiceWorker} from './sw-register';
import './globals.css';
const origin='https://'+(process.env.VERCEL_PROJECT_PRODUCTION_URL || 'loopcut-sticker-studio.vercel.app');
const title='Loopcut — Sticker Studio';
const description='Turn an X clip, video, or GIF into a sticker. Trim the loop, pick a size, and share it.';
export const metadata: Metadata={metadataBase:new URL(origin),title,description,icons:{icon:'/favicon.svg',apple:'/icons/apple-touch-icon.png'},appleWebApp:{capable:true,title:'LoopCut',statusBarStyle:'default'},openGraph:{title,description,type:'website',images:[{url:'/art/cat.png',width:512,height:512}]},twitter:{card:'summary',title,description,images:['/art/cat.png']}};
export const viewport:Viewport={themeColor:'#cbf976',width:'device-width',initialScale:1,viewportFit:'cover'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {return <html lang="en"><body>{children}<ServiceWorker/></body></html>;}
