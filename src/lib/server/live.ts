import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {providerFetch} from './provider-fetch';
import {accountClient,accountConfiguration,accountResponse,freshSession} from './account-session-client';
import {readJson,draftId} from './drafts';
import {cleanPlaceFields} from './place-fields.cjs';
import {previewCsv} from './csv-review-preview.cjs';
import {normalizeVideoUrl} from '@/lib/video';

// Live journey: enabled only by explicit env flag plus a valid Supabase
// project URL/key. Every call carries the signed-in user's own access token;
// the database functions re-check account role, must_change and session
// freshness, so the publishable key alone grants nothing.
export function liveEnabled(){
 if(process.env.LIVE_JOURNEY_ENABLED!=='true')return false;
 try{
  const raw=process.env.SUPABASE_URL||'',u=new URL(raw);
  return u.protocol==='https:'&&raw===u.origin&&/^[a-z0-9-]+\.supabase\.co$/.test(u.hostname)&&!!process.env.SUPABASE_PUBLISHABLE_KEY;
 }catch{return false}
}

export type LiveSession={token:string;userId:string;updates:ReturnType<typeof accountClient>['updates'];origin:string};

export async function liveSession(req:NextRequest):Promise<LiveSession|null>{
 const config=accountConfiguration(req);
 if(!config)return null;
 try{
  const {client,updates}=accountClient(req,config);
  const session=await freshSession(client);
  if(!session)return null;
  const check=await client.auth.getUser(session.access_token);
  if(check.error||!check.data.user)return null;
  return {token:session.access_token,userId:check.data.user.id,updates,origin:config.origin};
 }catch{return null}
}

export function liveClient(token:string){
 return createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  global:{headers:{Authorization:`Bearer ${token}`},fetch:providerFetch}});
}

export async function liveRpcState(token:string){
 const {data,error}=await liveClient(token).rpc('yn_account_state');
 if(error)throw new Error('state unavailable');
 return z.object({role:z.enum(['visitor','owner','admin']),must_change:z.boolean()}).parse(data);
}

// After a password change the old sessions are deleted by the database
// trigger; the fresh login session is newer than pw_changed_at, which is
// exactly what yn_complete_password_change verifies before unlocking.
// Callers must only invoke this for a login that followed a change made
// through /api/account/password (marker cookie) — see the session route.
export async function liveTryComplete(token:string):Promise<boolean>{
 const {data,error}=await liveClient(token).rpc('yn_complete_password_change');
 return !error&&data===true;
}

type Op='draft-list'|'draft-create'|'draft-update'|'draft-delete'|'submission-list'|'submission-create'|'review-list'|'review-decide'|'publication-list'|'publication-unpublish';
const openingHoursOut=z.object({always24:z.boolean().optional(),from:z.string().optional(),to:z.string().optional(),days:z.array(z.number()).optional()}).nullable().optional();
const menuItemsOut=z.array(z.object({name:z.string(),price:z.string().nullish().transform(v=>v??''),description:z.string().nullish(),section:z.string().nullish(),image:z.string().nullish()})).nullable().optional();
const branchesOut=z.array(z.object({name:z.string(),address:z.string()})).nullable().optional();
const offersOut=z.array(z.object({title:z.string(),description:z.string(),starts_on:z.string(),ends_on:z.string()})).nullable().optional();
const draftOut=z.object({id:z.string().uuid(),name:z.string(),category:z.enum(['restaurant','cafe','entertainment']),address:z.string().nullish().transform(v=>v??''),phone:z.string().nullish().transform(v=>v??''),hours:z.string().nullish().transform(v=>v??''),description:z.string().nullish().transform(v=>v??''),latitude:z.number().finite().nullable().optional(),longitude:z.number().finite().nullable().optional(),published:z.boolean().optional(),video_url:z.string().nullable().optional(),facebook_url:z.string().nullable().optional(),instagram_url:z.string().nullable().optional(),website_url:z.string().nullable().optional(),opening_hours:openingHoursOut,menu_items:menuItemsOut,branches:branchesOut,offers:offersOut,amenities:z.array(z.string()).nullable().optional(),categories:z.array(z.enum(['restaurant','cafe','entertainment'])).nullable().optional()});
const submissionOut=z.object({id:z.string().uuid(),place_id:z.string().uuid(),name:z.string(),status:z.enum(['pending','approved','rejected','withdrawn']),decision_note:z.string().nullable(),image_count:z.number().int().min(0).optional(),submitted_at:z.string()});
const reviewOut=z.object({id:z.string().uuid(),place_id:z.string().uuid(),name:z.string(),category:z.enum(['restaurant','cafe','entertainment']),address:z.string(),phone:z.string(),hours:z.string(),description:z.string(),latitude:z.number().finite().nullable().optional(),longitude:z.number().finite().nullable().optional(),image_count:z.number().int().min(0).optional(),submitted_at:z.string(),video_url:z.string().nullable().optional(),facebook_url:z.string().nullable().optional(),instagram_url:z.string().nullable().optional(),website_url:z.string().nullable().optional(),opening_hours:openingHoursOut,menu_items:menuItemsOut,branches:branchesOut,offers:offersOut,amenities:z.array(z.string()).nullable().optional(),categories:z.array(z.enum(['restaurant','cafe','entertainment'])).nullable().optional()});
const coordsInput=z.object({latitude:z.number().finite().min(-90).max(90).nullable().optional(),longitude:z.number().finite().min(-180).max(180).nullable().optional()}).refine(v=>(v.latitude??null)===(v.longitude??null)||((v.latitude==null)===(v.longitude==null)));
const openingHoursInput=z.object({always24:z.boolean().optional(),from:z.string().regex(/^\d{2}:\d{2}$/).optional(),to:z.string().regex(/^\d{2}:\d{2}$/).optional(),days:z.array(z.number().int().min(1).max(7)).max(7).optional()}).strict().refine(v=>v.always24===true||((v.from===undefined)===(v.to===undefined)),{message:'opening from/to together'}).nullable().optional();
const menuItemsInput=z.array(z.object({name:z.string().trim().min(1).max(80),price:z.string().trim().max(40),description:z.string().trim().max(200).optional(),section:z.string().trim().max(40).optional(),image:z.string().trim().max(300).optional()}).strict()).max(200).nullable().optional();
const branchesInput=z.array(z.object({name:z.string().trim().min(1).max(120),address:z.string().trim().min(1).max(500)}).strict()).max(20).nullable().optional();
const offersInput=z.array(z.object({title:z.string().trim().min(1).max(120),description:z.string().trim().max(1000),starts_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),ends_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).strict().refine(o=>o.ends_on>=o.starts_on,{message:'offer ends before it starts'})).max(20).nullable().optional();
const categoriesInput=z.array(z.enum(['restaurant','cafe','entertainment'])).min(1).max(3).nullable().optional().refine(v=>!v||new Set(v).size===v.length,{message:'duplicate category'});
const amenitiesInput=z.array(z.string().trim().regex(/^[a-z0-9_]{1,40}$/)).max(14).nullable().optional().refine(v=>!v||new Set(v).size===v.length,{message:'duplicate amenity'});
const urlText=z.string().trim().max(500).refine(v=>v===''||/^https?:\/\//i.test(v)).nullable().optional();
const extrasInput=z.object({video_url:urlText,facebook_url:urlText,instagram_url:urlText,website_url:urlText,opening_hours:openingHoursInput,menu_items:menuItemsInput,branches:branchesInput,offers:offersInput,amenities:amenitiesInput,categories:categoriesInput}).strict();
const decision=z.object({decision:z.enum(['approved','rejected']),note:z.string().trim().max(500)}).strict().refine(v=>v.decision!=='rejected'||!!v.note);
const submitInput=z.object({draftId:z.string().uuid()}).strict();

function rpcFailure(error:{code?:string},op:Op,respond:(d:unknown,s:number)=>Response){
 if(error.code==='42501')return respond({error:op.startsWith('review-')?'غير مصرح':'المكان غير متاح أو الحساب غير مفعّل'},403);
 if(error.code==='23505')return respond({error:'يوجد طلب قيد المراجعة لهذه المسودة بالفعل'},409);
 if(error.code==='P0001')return respond({error:op==='review-decide'?'الطلب لم يعد قيد المراجعة':'لا يمكن تنفيذ الطلب في حالته الحالية؛ يوجد طلب قيد المراجعة أو تغيّرت الحالة'},409);
 if(error.code==='22023'||error.code==='23514')return respond({error:'بيانات غير صالحة'},400);
 console.error('Live journey RPC failed');
 return respond({error:'تعذّرت العملية'},503);
}


// قراءة متسامحة: أي صف مش مظبوط بيتشال لوحده بدل ما يفشل الطلب كله
// (ده اللي كان بيسقّط مساحة صاحب المكان لما صنف فيه section=null).
function safeList<T>(schema:z.ZodType<T>,data:unknown,limit=200):T[]{
 const rows=Array.isArray(data)?data:[];
 const out:T[]=[];
 for(const row of rows){
  const parsed=schema.safeParse(row);
  if(parsed.success)out.push(parsed.data);
  else if(out.length<limit)console.error('Row skipped:',parsed.error.issues[0]?.path?.join('.')||'',parsed.error.issues[0]?.message||'');
 }
 return out.slice(0,limit);
}

export async function handleLiveJourney(req:NextRequest,op:Op,rawId?:string){
 const session=await liveSession(req);
 if(!session)return accountResponse({error:'يلزم تسجيل الدخول'},401);
 const respond=(data:unknown,status:number)=>accountResponse(data,status,session.updates);
 if(!['GET','HEAD'].includes(req.method.toUpperCase())&&req.headers.get('origin')!==session.origin){
  return respond({error:'الطلب غير مسموح'},403);
 }
 try{
  let id:string|undefined;
  if(['draft-update','draft-delete','review-decide','publication-unpublish'].includes(op)){
   const parsed=draftId.safeParse(rawId);
   if(!parsed.success)return respond({error:'بيانات غير صالحة'},400);
   id=parsed.data;
  }
  const client=liveClient(session.token);
  let name:string,args:Record<string,unknown>={};
  switch(op){
   case 'draft-list':name='yn_owner_places';break;
   case 'publication-list':name='yn_owner_publications';break;
   case 'submission-list':name='yn_owner_submissions';break;
   case 'review-list':name='yn_review_queue';break;
   case 'draft-create':case 'draft-update':{
    const raw=await readJson(req);
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return respond({error:'بيانات غير صالحة'},400);
    const record=raw as Record<string,unknown>;
    const coords=coordsInput.safeParse({latitude:record.latitude,longitude:record.longitude});
    if(!coords.success)return respond({error:'إحداثيات غير صالحة؛ اكتب خط العرض وخط الطول معًا أو سيبهما فارغين'},400);
    const extras=extrasInput.safeParse({video_url:record.video_url??null,facebook_url:record.facebook_url??null,instagram_url:record.instagram_url??null,website_url:record.website_url??null,opening_hours:record.opening_hours??null,menu_items:record.menu_items??null,branches:record.branches??null,offers:record.offers??null,amenities:record.amenities??null,categories:record.categories??null});
    if(!extras.success)return respond({error:'بيانات إضافية غير صالحة؛ راجع رابط الفيديو وروابط التواصل والمواعيد والمنيو.'},400);
    let videoUrl=extras.data.video_url||null;
    if(videoUrl){const normalized=normalizeVideoUrl(videoUrl);if(!normalized)return respond({error:'رابط الفيديو غير صالح؛ الصق رابط يوتيوب أو فيميو أو رابط ملف فيديو مباشر بصيغة https (مثل MP4).'},400);videoUrl=normalized}
    const {latitude:securedLat,longitude:securedLng,video_url:secVideo,facebook_url:secFb,instagram_url:secIg,website_url:secWeb,opening_hours:secHours,menu_items:secMenu,branches:secBranches,offers:secOffers,amenities:secAmenities,categories:secCategories,...sixFields}=record;
    void securedLat;void securedLng;void secVideo;void secFb;void secIg;void secWeb;void secHours;void secMenu;void secBranches;void secOffers;void secAmenities;void secCategories;
    const value=cleanPlaceFields(sixFields);
    if(!value)return respond({error:'بيانات غير صالحة'},400);
    name='yn_place_save';
    args={p_id:id??null,p_name:value.name,p_category:value.category,p_address:value.address,p_phone:value.phone,p_hours:value.hours,p_description:value.description,p_latitude:coords.data.latitude??null,p_longitude:coords.data.longitude??null,p_video_url:videoUrl,p_facebook_url:extras.data.facebook_url||null,p_instagram_url:extras.data.instagram_url||null,p_website_url:extras.data.website_url||null,p_opening_hours:extras.data.opening_hours??null,p_menu_items:extras.data.menu_items??null,p_branches:extras.data.branches??null,p_offers:extras.data.offers??null,p_amenities:extras.data.amenities??null,p_categories:extras.data.categories??null};
    break;
   }
   case 'draft-delete':name='yn_place_delete';args={p_id:id};break;
   case 'publication-unpublish':name='yn_owner_unpublish';args={p_id:id};break;
   case 'submission-create':{
    const parsed=submitInput.safeParse(await readJson(req));
    if(!parsed.success)return respond({error:'بيانات غير صالحة'},400);
    name='yn_place_submit';args={p_id:parsed.data.draftId};break;
   }
   case 'review-decide':{
    const parsed=decision.safeParse(await readJson(req));
    if(!parsed.success)return respond({error:'بيانات غير صالحة'},400);
    name='yn_review_decide';args={p_submission:id,p_decision:parsed.data.decision,p_note:parsed.data.note};break;
   }
  }
  const {data,error}=await client.rpc(name,args);
  if(error)return rpcFailure(error,op,respond);
  if(op==='draft-list')return respond({drafts:safeList(draftOut,data)},200);
  if(op==='submission-list')return respond({submissions:safeList(submissionOut,data)},200);
  if(op==='review-list')return respond({submissions:safeList(reviewOut,data)},200);
  if(op==='publication-list')return respond({publications:safeList(z.object({id:z.string().uuid(),name:z.string(),visible:z.boolean()}),data)},200);
  if(op==='draft-delete')return respond({deleted:true},200);
  if(op==='publication-unpublish')return respond({unpublished:true},200);
  if(op==='review-decide')return respond({decided:true},200);
  const returnedId=z.string().uuid().parse(data);
  return op==='submission-create'
   ?respond({submission:{id:returnedId}},201)
   :respond({draft:{id:returnedId}},op==='draft-create'?201:200);
 }catch{console.error('Live journey unavailable');return respond({error:'تعذّرت العملية'},503)}
}

// CSV import (six columns). Valid rows become drafts and are submitted for
// review immediately; nothing is published without an admin decision.
export async function handleLiveCsvImport(req:NextRequest){
 const session=await liveSession(req);
 if(!session)return accountResponse({error:'يلزم تسجيل الدخول'},401);
 if(req.headers.get('origin')!==session.origin)return accountResponse({error:'الطلب غير مسموح'},403,session.updates);
 const respond=(data:unknown,status:number)=>accountResponse(data,status,session.updates);
 try{
  const text=await req.text();
  const bytes=new TextEncoder().encode(text);
  let rows;
  try{rows=previewCsv(bytes)}catch{return respond({error:'تعذّرت قراءة الملف. تأكد من ترميز UTF-8 والأعمدة الستة وترتيبها name,category,address,phone,hours,description.'},400)}
  const client=liveClient(session.token);
  let imported=0,submitted=0;
  const failed:{line:number;error:string}[]=[];
  for(const row of rows){
   if(row.errors.length||!row.value){failed.push({line:row.line,error:'صف غير صالح: '+row.errors.join(', ')});continue}
   const v=row.value;
   const saved=await client.rpc('yn_place_save',{p_id:null,p_name:v.name,p_category:v.category,p_address:v.address,p_phone:v.phone,p_hours:v.hours,p_description:v.description});
   if(saved.error){failed.push({line:row.line,error:'تعذّر حفظ الصف'});continue}
   imported++;
   const sent=await client.rpc('yn_place_submit',{p_id:saved.data});
   if(sent.error){failed.push({line:row.line,error:'حُفظت المسودة ولم تُرسل للمراجعة'});continue}
   submitted++;
  }
  return respond({imported,submitted,failed},200);
 }catch{console.error('Live CSV import unavailable');return respond({error:'تعذّر استيراد الملف'},503)}
}
