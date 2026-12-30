import {sitemapHeaders,xmlPrefix,sitemapOrigin,sitemapCount} from '@/lib/server/sitemap';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(){try{
 const origin=sitemapOrigin();
 if(!origin)return new Response(`${xmlPrefix}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>`,{headers:sitemapHeaders});
 const count=await sitemapCount(),pages=Math.ceil(count/50000);
 // Protocol limits each sitemap index to 50,000 entries; fail closed if exceeded.
 if(!Number.isSafeInteger(count)||count<0||pages>42950)throw new Error('Sitemap limit exceeded');
 const entries=`<sitemap><loc>${origin}/sitemap-static.xml</loc></sitemap>`+Array.from({length:pages},(_,i)=>`<sitemap><loc>${origin}/sitemaps/${i+1}.xml</loc></sitemap>`).join('');
 return new Response(`${xmlPrefix}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</sitemapindex>`,{headers:sitemapHeaders});
}catch{console.error('Sitemap unavailable');
 // Never hand Google a 5xx: fall back to the static index so the public pages
 // stay discoverable even if the catalog read fails for a moment.
 const fallback=(()=>{try{return sitemapOrigin()||'https://yalla-nakhrog.vercel.app'}catch{return 'https://yalla-nakhrog.vercel.app'}})();
 return new Response(`${xmlPrefix}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${fallback}/sitemap-static.xml</loc></sitemap></sitemapindex>`,{headers:sitemapHeaders})}}
