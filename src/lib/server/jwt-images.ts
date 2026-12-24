import {providerFetch} from '@/lib/server/provider-fetch';
import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {draftId,json,verifiedSession} from './drafts';
import {jwtJourneyEnabled} from './jwt-journey';
import {readPlaceImage} from './place-images';
import {normalizePlaceImage,MAX_OUTPUT_BYTES} from './place-image.cjs';
// Not deployed by default. Only an explicit, protected preview can use it.
export function jwtImagesEnabled(){return jwtJourneyEnabled()&&process.env.DRAFT_IMAGES_ENABLED==='true'&&process.env.JWT_DRAFT_IMAGES_ENABLED==='true'}
type Op='list'|'create'|'get'|'delete';
export async function handleJwtImages(req:Request,op:Op,rawDraft:string,rawImage?:string){
 try{
  const d=draftId.safeParse(rawDraft),i=rawImage===undefined?null:draftId.safeParse(rawImage);
  if(!d.success||((op==='get'||op==='delete')&&(!i||!i.success)))return json({error:'بيانات غير صالحة'},400);
  const session=await verifiedSession(req);if(!session)return json({error:'يلزم تسجيل الدخول'},401);
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:`Bearer ${session.accessToken}`},fetch:providerFetch}});
  let name:string,args:Record<string,unknown>={p_draft:d.data};
  if(op==='create'){const bytes=await readPlaceImage(req);if(!bytes)return json({error:'اختر صورة JPEG أو PNG سليمة بحجم لا يزيد عن ٣ ميجابايت'},400);name='journey_image_create';args.p_data=bytes.toString('base64')}
  else if(op==='list')name='journey_image_list';else{name=op==='get'?'journey_image_get':'journey_image_delete';args.p_image=i?.data}
  const {data,error}=await client.rpc(name,args);
  if(error){if(error.code==='P0001'&&error.message==='Too many requests')return json({error:'طلبات كثيرة، حاول لاحقًا'},429);if(error.code==='23514')return json({error:'الحد الأقصى أربع صور لكل مسودة'},409);if(error.code==='42501'||error.code==='23503')return json({error:'الصورة أو المسودة غير متاحة'},404);if(error.code==='22023')return json({error:'الصورة غير صالحة'},400);console.error('Private image provider failed');return json({error:'تعذرت العملية'},503)}
  if(op==='delete')return data===true?json({deleted:true}):json({error:'الصورة غير متاحة'},404);
  if(!Array.isArray(data))return json({error:'تعذرت العملية'},503);
  if(op==='list')return json({images:data});
  if(op==='create')return data[0]?.id?json({image:{id:data[0].id}},201):json({error:'تعذرت العملية'},503);
  if(!data[0])return json({error:'الصورة غير متاحة'},404);
  // RPCs can be called directly; never trust stored bytes, MIME or metadata.
  const raw=data[0].data;if(typeof raw!=='string'||raw.length>Math.ceil(MAX_OUTPUT_BYTES/3)*4+Math.ceil(MAX_OUTPUT_BYTES/57)*2)return json({error:'الصورة غير متاحة'},404);
  let image:Buffer;try{image=await normalizePlaceImage(Buffer.from(raw,'base64'))}catch{return json({error:'الصورة غير متاحة'},404)}
  return new Response(new Uint8Array(image),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }catch{console.error('Private image request unavailable');return json({error:'تعذرت العملية'},503)}
}
