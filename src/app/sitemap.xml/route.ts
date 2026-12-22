import {catalogEnabled,publicCatalog} from '@/lib/server/catalog';
import {z} from 'zod';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store, max-age=0'};
const empty='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>';
// Remains empty during the closed beta. Never derive the canonical host from request headers.
export async function GET(){
 if(process.env.SITEMAP_ENABLED!=='true'||!catalogEnabled())return new Response(empty,{headers});
 let origin:string;
 try{
  const value=process.env.SITEMAP_ORIGIN;if(!value)throw new Error();
  const parsed=new URL(value);
  if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)throw new Error();
  origin=parsed.origin;
 }catch{return new Response('Sitemap unavailable',{status:503,headers:{'Cache-Control':'no-store'}})}
 try{
  // visible_places() enforces visibility at the database boundary (currently capped at 50).
  const rows=await publicCatalog();
  const links=rows.flatMap(row=>{const id=z.string().uuid().safeParse(row.id);return id.success?[`<url><loc>${origin}/catalog/${id.data}</loc></url>`]:[]}).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${links}</urlset>`,{headers});
 }catch{console.error('Sitemap unavailable');return new Response('Sitemap unavailable',{status:503,headers:{'Cache-Control':'no-store'}})}
}
