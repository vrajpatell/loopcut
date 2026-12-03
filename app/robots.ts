import type {MetadataRoute} from 'next';
export default function robots():MetadataRoute.Robots {
 return {rules:{userAgent:'*',allow:'/',disallow:['/api/','/s/']},sitemap:'https://loopcut-sticker-studio.vercel.app/sitemap.xml'};
}
