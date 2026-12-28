import 'server-only';
import {withPublicCatalog} from './drafts';
import {catalogEnabled} from './catalog';
import {productionRuntime} from './environment-gate';
import {createClient} from '@supabase/supabase-js';
import {providerFetch} from './provider-fetch';
import {z} from 'zod';
export const sitemapHeaders={'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store, max-age=0'};
export const xmlPrefix='<?xml version="1.0" encoding="UTF-8"?>';
export function sitemapOrigin(){
 if(!catalogEnabled())return null;
 const value=process.env.SITEMAP_ORIGIN;
 if(!value)throw new Error('Sitemap origin not configured');
 const parsed=new URL(value);
 if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)throw new Error('Invalid sitemap origin');
 return parsed.origin;
}
// Production runs on the Supabase REST API (no DATABASE_URL), so the sitemap
// must read through RPCs there. The direct pg path stays for local/CI runs
// where DATABASE_URL is configured.
function restClient(){
 return createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
}
export async function sitemapCount(){
 if(!productionRuntime())return withPublicCatalog(async db=>Number((await db.query('select app_catalog.sitemap_count() as count')).rows[0].count));
 const {data,error}=await restClient().rpc('yn_sitemap_count');
 if(error)throw new Error('Sitemap count unavailable');
 return z.number().int().min(0).parse(data);
}
export async function sitemapIds(offset:number){
 if(!productionRuntime())return withPublicCatalog(async db=>(await db.query('select id from app_catalog.sitemap_ids($1)',[offset])).rows.map(row=>z.string().uuid().parse(row.id)));
 const {data,error}=await restClient().rpc('yn_sitemap_ids',{p_offset:offset});
 if(error)throw new Error('Sitemap ids unavailable');
 return z.array(z.string().uuid()).parse(data);
}
export const unavailable=()=>new Response('Sitemap unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
