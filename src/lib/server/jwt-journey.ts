import {providerFetch} from '@/lib/server/provider-fetch';
import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {journeyPreviewEnabled} from './journey';
import {verifiedSession,json,readDraft,readJson,draftId} from './drafts';
import {decisionInput,submissionInput} from './reviews';
import {journeyRows} from './journey-output';

type Operation='draft-list'|'draft-create'|'draft-update'|'draft-delete'|'submission-list'|'submission-create'|'review-list'|'review-decide'|'publication-list'|'publication-unpublish';
// Never enabled on production. This path requires separately deployed RPCs.
export function jwtJourneyEnabled(){return journeyPreviewEnabled()&&process.env.JWT_JOURNEY_ENABLED==='true'}
function rpcError(error:{code?:string;message?:string},operation:Operation){
 if(error.code==='42501')return json({error:operation.startsWith('review-')?'غير مصرح':'المكان غير متاح'},403);
 if(error.code==='23505')return json({error:'يوجد طلب قيد المراجعة لهذه المسودة'},409);
 if(error.code==='23503'||error.code==='23001')return json({error:operation==='draft-delete'?'لا يمكن حذف مسودة مرتبطة بطلب مراجعة':'المسودة غير متاحة'},operation==='draft-delete'?409:404);
 if(error.code==='P0001'&&error.message==='Submission withdrawn')return json({error:'ألغى صاحب المكان النشر بعد إرسال هذا الطلب؛ لا يمكن الموافقة عليه. ارفض الطلب أولًا، ثم يمكن لصاحب المكان إرسال نسخة جديدة.'},409);
 if(error.code==='P0001'&&error.message==='Too many requests')return json({error:'طلبات كثيرة، حاول مرة أخرى بعد دقيقة'},429);
 if(error.code==='P0001'&&error.message==='Draft limit reached')return json({error:'وصلت للحد الأقصى للمسودات'},409);
 if(error.code==='22023'||error.code==='23514')return json({error:'بيانات غير صالحة'},400);
 console.error('JWT journey provider request failed');return json({error:'تعذرت العملية'},503);
}
export async function handleJwtJourney(req:Request,operation:Operation,rawId?:string){
 try{
  const session=await verifiedSession(req);if(!session)return json({error:'يلزم تسجيل الدخول'},401);
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:`Bearer ${session.accessToken}`},fetch:providerFetch}});
  let name:string,args:Record<string,unknown>={};let id:string|undefined;
  if(['draft-update','draft-delete','review-decide','publication-unpublish'].includes(operation)){const parsed=draftId.safeParse(rawId);if(!parsed.success)return json({error:'بيانات غير صالحة'},400);id=parsed.data}
  switch(operation){
   case 'draft-list':name='journey_draft_list';break;
   case 'draft-create':case 'draft-update':{
    const draft=await readDraft(req);if(!draft)return json({error:'بيانات غير صالحة'},400);
    name=operation==='draft-create'?'journey_draft_create':'journey_draft_update';
    args={p_name:draft.name,p_category:draft.category,p_description:draft.description,p_address:draft.address,p_hours:draft.hours,p_latitude:draft.latitude,p_longitude:draft.longitude,...(id?{p_id:id}:{})};break;
   }
   case 'draft-delete':name='journey_draft_delete';args={p_id:id};break;
   case 'submission-list':name='journey_submission_list';break;
   case 'submission-create':{const parsed=submissionInput.safeParse(await readJson(req));if(!parsed.success)return json({error:'بيانات غير صالحة'},400);name='journey_submission_create';args={p_draft:parsed.data.draftId};break}
   case 'review-list':name='journey_review_queue';break;
   case 'review-decide':{const parsed=decisionInput.safeParse(await readJson(req));if(!parsed.success)return json({error:'بيانات غير صالحة'},400);name='journey_review_decide';args={p_id:id,p_decision:parsed.data.decision,p_note:parsed.data.note||''};break}
   case 'publication-list':name='journey_publications';break;
   case 'publication-unpublish':name='journey_unpublish';args={p_id:id};break;
  }
  const {data,error}=await client.rpc(name,args);if(error)return rpcError(error,operation);
  if(operation==='draft-delete')return data===true?json({deleted:true}):json({error:'المسودة غير موجودة'},404);
  if(operation==='publication-unpublish')return data===true?json({unpublished:true}):json({error:'المكان غير متاح'},404);
  const rows=journeyRows(operation.startsWith('draft-')?'draft':operation==='publication-list'?'publication':'submission',data);
  if(operation==='draft-list')return json({drafts:rows});
  if(operation==='submission-list'||operation==='review-list')return json({submissions:rows});
  if(operation==='publication-list')return json({publications:rows});
  if(rows.length>1)return json({error:'تعذرت العملية'},503);
  if(!rows[0])return json({error:operation.startsWith('draft-')?'المسودة غير موجودة':'الطلب غير متاح'},404);
  return operation.startsWith('draft-')?json({draft:rows[0]},operation==='draft-create'?201:200):json({submission:rows[0]},operation==='submission-create'?201:200);
 }catch{console.error('JWT journey unavailable');return json({error:'تعذرت العملية'},503)}
}
