import 'server-only';
import {withPublicCatalog} from './drafts';
import {catalogEnabled} from './catalog';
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
export async function sitemapCount(){return withPublicCatalog(async db=>Number((await db.query('select app_catalog.sitemap_count() as count')).rows[0].count))}
export async function sitemapIds(offset:number){return withPublicCatalog(async db=>(await db.query('select id from app_catalog.sitemap_ids($1)',[offset])).rows.map(row=>z.string().uuid().parse(row.id)))}
export const unavailable=()=>new Response('Sitemap unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
