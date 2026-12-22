import {sitemapHeaders,xmlPrefix,sitemapOrigin,sitemapIds,unavailable} from '@/lib/server/sitemap';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{page:string}>}){
 const raw=(await params).page;const match=/^([1-9]\d{0,4})\.xml$/.exec(raw);
 if(!match||Number(match[1])>42950)return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 try{const origin=sitemapOrigin();if(!origin)return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 const ids=await sitemapIds((Number(match[1])-1)*50000);
 const entries=ids.map(id=>`<url><loc>${origin}/catalog/${id}</loc></url>`).join('');
 return new Response(`${xmlPrefix}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`,{headers:sitemapHeaders});
 }catch{console.error('Sitemap unavailable');return unavailable()}
}
