import type {MetadataRoute} from 'next';
export default function sitemap():MetadataRoute.Sitemap {
 return ['', '/guide'].map(path=>({url:'https://loopcut-sticker-studio.vercel.app'+path}));
}
