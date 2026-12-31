import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {providerFetch} from './provider-fetch';
import {isShowcasePlace} from '../amenities';
import {productionRuntime} from './environment-gate';

// Default off. Never set the flag until the database function, ownership and
// direct-provider permissions have been independently reviewed and approved.
export function productionCatalogEnabled(){
 if(!productionRuntime() || process.env.PRODUCTION_CATALOG_ENABLED!=='true' || !process.env.SUPABASE_PUBLISHABLE_KEY)return false;
 try{const raw=process.env.SUPABASE_URL||'';const u=new URL(raw);return u.protocol==='https:' && raw===u.origin && /^[a-z0-9-]+\.supabase\.co$/.test(u.hostname)}catch{return false}
}
const place=z.object({id:z.string().uuid(),name:z.string().trim().min(1).max(120),category:z.enum(['restaurant','cafe','entertainment']),address:z.string().max(500),description:z.string().max(3000),phone:z.string().max(30).optional(),hours:z.string().max(500).optional(),latitude:z.number().finite().nullable().optional(),longitude:z.number().finite().nullable().optional(),image_count:z.number().int().min(0).optional(),video_url:z.string().max(500).optional(),facebook_url:z.string().max(500).optional(),instagram_url:z.string().max(500).optional(),website_url:z.string().max(500).optional(),opening_hours:z.object({always24:z.boolean().optional(),from:z.string().max(5).optional(),to:z.string().max(5).optional(),days:z.array(z.number().int().min(1).max(7)).max(7).optional()}).nullable().optional(),menu_items:z.array(z.object({name:z.string().max(120),price:z.string().max(60).nullish().transform(v=>v??''),description:z.string().max(300).nullish(),section:z.string().max(60).nullish(),image:z.string().max(500).nullish()})).max(300).nullable().optional(),branches:z.array(z.object({name:z.string().max(200),address:z.string().max(600)})).max(20).nullable().optional(),offers:z.array(z.object({title:z.string().max(200),description:z.string().max(1200),starts_on:z.string().max(20),ends_on:z.string().max(20)})).max(20).nullable().optional(),amenities:z.array(z.string().max(40)).max(14).nullable().optional(),categories:z.array(z.enum(['restaurant','cafe','entertainment'])).max(3).nullable().optional()});
const input=z.object({query:z.string().max(120),category:z.enum(['','restaurant','cafe','entertainment','food','offers']),offset:z.number().int().min(0).max(9980),id:z.string().uuid().nullable()});
export type PlaceMenuFile={url:string;kind:'image'|'pdf'}|null;

export async function readPlaceBadges(ids:string[]):Promise<Record<string,{verified?:boolean;plan?:string;hidden?:boolean}>>{
 if(!productionCatalogEnabled()||!ids.length)return {};
 const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
 try{const {data,error}=await client.rpc('yn_place_badges',{p_ids:ids.slice(0,40)});if(error)return {};return (data??{}) as Record<string,{verified?:boolean;plan?:string;hidden?:boolean}>}catch{return {}}
}

export async function readPlaceVerified(id:string):Promise<boolean>{
 if(!productionCatalogEnabled())return false;
 const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
 try{const {data,error}=await client.rpc('yn_place_verified',{p_id:id});if(error)return false;return data===true}catch{return false}
}

export async function readPlaceMenuFile(id:string):Promise<PlaceMenuFile>{
 if(!productionCatalogEnabled())return null;
 const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
 const {data,error}=await client.rpc('yn_place_menu_file',{p_id:id});
 if(error)return null;
 const parsed=z.object({url:z.string().max(600).nullable().optional(),kind:z.enum(['image','pdf']).optional()}).safeParse(data);
 if(!parsed.success||!parsed.data.url)return null;
 return {url:parsed.data.url,kind:parsed.data.kind==='pdf'?'pdf':'image'};
}

export async function readProductionCatalog(query:string,category:string,offset:number,id:string|null){
 if(!productionCatalogEnabled())throw new Error('Production catalog unavailable');
 const args=input.parse({query,category,offset,id});
 const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
 const {data,error}=await client.rpc('yn_public_catalog',{p_query:args.query,p_category:args.category,p_offset:args.offset,p_id:args.id});
 if(error)throw new Error('Production catalog unavailable');
 // Parse row by row: one malformed published snapshot must never hide every
// other approved place from the homepage, explore, catalog and favorites.
// Snapshots written before the extras existed can carry JSON null for
// menu/branches/offers, which the nullable schema above now tolerates.
const rows:Array<z.infer<typeof place>>=[];
for(const row of Array.isArray(data)?data:[]){
  const parsed=place.safeParse(row);
  if(parsed.success){rows.push(parsed.data);continue}
  // لو صف فيه حقل غريب، منخليش المكان كله يختفي: بناخد الأساسيات
  // ونسيب الباقي افتراضيًا (كان سبب اختفاء مطعم من الرئيسية).
  const core=z.object({id:z.string().uuid(),name:z.string().min(1).max(120),category:z.enum(['restaurant','cafe','entertainment']),address:z.string().max(500).nullish().transform(v=>v??''),description:z.string().max(3000).nullish().transform(v=>v??'')}).safeParse(row);
  if(core.success){rows.push({...core.data,phone:'',hours:''} as unknown as typeof rows[number]);console.error('Production catalog row salvaged:',core.data.id)}
  else console.error('Production catalog row skipped');
}
if(id&&rows.length===0)throw new Error('Production catalog unavailable');
const ratings=await readRatings(client);
return rows.slice(0,21).map(p=>({...p,rating:ratings[p.id]?.average??null,reviewCount:ratings[p.id]?.count??0,imageCount:isShowcasePlace(p.id)?Math.max(1,p.image_count??0):(p.image_count??0),openingHours:p.opening_hours??null,menuItems:p.menu_items??[],branches:p.branches??[],offers:p.offers??[],amenities:p.amenities??[],categories:p.categories??[p.category]}));
}

// Aggregate public ratings (yn_place_ratings). Best effort on purpose: a
// ratings hiccup must never hide the catalog itself.
const ratingMap=z.record(z.string(),z.object({average:z.number().nullable(),count:z.number().int().min(0)}));
type Ratings=Record<string,{average:number|null;count:number}>;
type RpcCapable={rpc:(name:string,args?:Record<string,unknown>)=>{then:(ok:(v:{data:unknown;error:unknown})=>unknown)=>unknown}};
async function readRatings(client:RpcCapable):Promise<Ratings>{
 try{
  const {data,error}=await (client.rpc('yn_place_ratings',{}) as unknown as Promise<{data:unknown;error:unknown}>);
  if(error)return {};
  const parsed=ratingMap.safeParse(data);return parsed.success?parsed.data:{};
 }catch{return {}}
}
const counts=z.object({all:z.number().int().min(0),food:z.number().int().min(0),restaurant:z.number().int().min(0),cafe:z.number().int().min(0),entertainment:z.number().int().min(0),offers:z.number().int().min(0)});
export type PublicCounts=z.infer<typeof counts>;
export async function readProductionCounts(){
 if(!productionCatalogEnabled())throw new Error('Production catalog unavailable');
 const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
 const {data,error}=await client.rpc('yn_public_counts');
 if(error)throw new Error('Production catalog unavailable');
 const parsed=counts.safeParse(data);
 return parsed.success?parsed.data:{all:0,food:0,restaurant:0,cafe:0,entertainment:0,offers:0};
}
