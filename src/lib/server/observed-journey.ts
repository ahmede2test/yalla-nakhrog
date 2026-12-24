import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {journeyPreviewEnabled} from './journey';
import {verifiedSession,json,readJson,draftId} from './drafts';
import {providerFetch} from './provider-fetch';
import {cleanPlaceFields} from './place-fields.cjs';
import {submissionInput} from './reviews';

// Temporary bridge for an isolated preview with reviewed fixture RPCs only.
// Cannot be turned on in production; it does not implement production auth,
// quotas, MFA verification, or safe password-change/session orchestration.
export function observedJourneyEnabled(){return journeyPreviewEnabled() && process.env.OBSERVED_JOURNEY_PREVIEW_ENABLED==='true'}
type Op='draft-list'|'draft-create'|'draft-update'|'draft-delete'|'submission-list'|'submission-create'|'review-list'|'review-decide';
const fields={id:z.string().uuid(),name:z.string(),category:z.enum(['restaurant','cafe','entertainment']),address:z.string(),phone:z.string(),hours:z.string(),description:z.string()};
const draft=z.object(fields);
const submission=z.object({id:z.string().uuid(),place_id:z.string().uuid(),name:z.string(),status:z.enum(['pending','approved','rejected','withdrawn']),decision_note:z.string(),submitted_at:z.string()});
const review=z.object({...fields,place_id:z.string().uuid(),submitted_at:z.string()});
const decision=z.object({decision:z.enum(['approved','rejected']),note:z.string().trim().max(500)}).strict().refine(v=>v.decision!=='rejected'||!!v.note);
function rpcError(error:{code?:string}){
 if(error.code==='42501')return json({error:'غير مصرح أو المكان غير متاح'},403);
 if(error.code==='23505'||error.code==='P0001')return json({error:'لا يمكن تنفيذ الطلب في حالته الحالية'},409);
 if(error.code==='22023'||error.code==='23514')return json({error:'بيانات غير صالحة'},400);
 console.error('Observed preview RPC failed');return json({error:'تعذرت العملية'},503);
}
export async function handleObservedJourney(req:Request,op:Op,rawId?:string){
 if(!observedJourneyEnabled())return json({error:'الخدمة غير مفعّلة'},503);
 try{
  const session=await verifiedSession(req);if(!session)return json({error:'يلزم تسجيل الدخول'},401);
  let id:string|undefined;
  if(['draft-update','draft-delete','review-decide'].includes(op)){const parsed=draftId.safeParse(rawId);if(!parsed.success)return json({error:'بيانات غير صالحة'},400);id=parsed.data}
  let name:string,args:Record<string,unknown>={};
  const params=new URL(req.url).searchParams;
  const uuidCursor=z.string().uuid();
  if(['draft-list','review-list'].includes(op)){
   if([...params.keys()].some(k=>k!=='after')||params.getAll('after').length>1||(params.has('after')&&!uuidCursor.safeParse(params.get('after')).success))return json({error:'مؤشر الصفحة غير صالح'},400);
  }
  if(op==='submission-list'){
   const at=params.get('before_at'),beforeId=params.get('before_id');
   if([...params.keys()].some(k=>!['before_at','before_id'].includes(k))||params.getAll('before_at').length>1||params.getAll('before_id').length>1||((at===null)!==(beforeId===null))||(beforeId!==null&&!uuidCursor.safeParse(beforeId).success)||(at!==null&&(at.length>40||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(at)||!Number.isFinite(Date.parse(at)))))return json({error:'مؤشر الصفحة غير صالح'},400);
  }
  switch(op){
   case 'draft-list':name='experimental_owner_places';args={p_after:params.get('after'),p_limit:100};break;
   case 'submission-list':name='experimental_owner_submissions';args={p_before_at:params.get('before_at'),p_before_id:params.get('before_id'),p_limit:100};break;
   case 'review-list':name='experimental_review_queue';args={p_after:params.get('after'),p_limit:100};break;
   case 'draft-create':case 'draft-update':{
    const value=cleanPlaceFields(await readJson(req));if(!value)return json({error:'بيانات غير صالحة'},400);
    name='experimental_place_save';args={p_id:id??null,p_name:value.name,p_category:value.category,p_address:value.address,p_phone:value.phone,p_hours:value.hours,p_description:value.description};break;
   }
   case 'draft-delete':name='experimental_place_delete';args={p_id:id};break;
   case 'submission-create':{const parsed=submissionInput.safeParse(await readJson(req));if(!parsed.success)return json({error:'بيانات غير صالحة'},400);name='experimental_place_submit';args={p_id:parsed.data.draftId};break}
   case 'review-decide':{const parsed=decision.safeParse(await readJson(req));if(!parsed.success)return json({error:'بيانات غير صالحة'},400);name='experimental_review';args={p_submission:id,p_decision:parsed.data.decision,p_note:parsed.data.note};break}
  }
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:`Bearer ${session.accessToken}`},fetch:providerFetch}});
  const {data,error}=await client.rpc(name,args);if(error)return rpcError(error);
  if(op==='draft-list')return json({drafts:z.array(draft).max(100).parse(data)});
  if(op==='submission-list')return json({submissions:z.array(submission).max(100).parse(data)});
  if(op==='review-list')return json({submissions:z.array(review).max(100).parse(data)});
  if(op==='draft-delete')return (data===null||data==='')?json({deleted:true}):json({error:'تعذرت العملية'},503);
  if(op==='review-decide')return (data===null||data==='')?json({decided:true}):json({error:'تعذرت العملية'},503);
  const returnedId=z.string().uuid().parse(data);
  return op==='submission-create'?json({submission:{id:returnedId}},201):json({draft:{id:returnedId}},op==='draft-create'?201:200);
 }catch{console.error('Observed preview journey unavailable');return json({error:'تعذرت العملية'},503)}
}
