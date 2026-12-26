import {observedJourneyEnabled,handleObservedJourney} from '@/lib/server/observed-journey';
import {jwtJourneyEnabled,handleJwtJourney} from '@/lib/server/jwt-journey';
import {enabled,authorizeUser,json,readDraft,updateDraft,deleteDraft,draftId} from '@/lib/server/drafts';
import {NextRequest} from 'next/server';
import {liveEnabled,handleLiveJourney} from '@/lib/server/live';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function PATCH(req:NextRequest,{params}:Context){
 if(liveEnabled())return handleLiveJourney(req,'draft-update',(await params).id);
 if(!enabled())return json({error:'الخدمة غير مفعّلة'},503);
 if(observedJourneyEnabled())return handleObservedJourney(req,'draft-update',(await params).id);if(jwtJourneyEnabled())return handleJwtJourney(req,'draft-update',(await params).id);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const id=draftId.safeParse((await params).id);const data=await readDraft(req);if(!id.success||!data)return json({error:'بيانات غير صالحة'},400);const draft=await updateDraft(user,id.data,data);return draft?json({draft}):json({error:'المسودة غير موجودة'},404)}catch{console.error('Draft update failed');return json({error:'تعذرت العملية'},503)}
}
export async function DELETE(req:NextRequest,{params}:Context){
 if(liveEnabled())return handleLiveJourney(req,'draft-delete',(await params).id);
 if(!enabled())return json({error:'الخدمة غير مفعّلة'},503);
 if(observedJourneyEnabled())return handleObservedJourney(req,'draft-delete',(await params).id);if(jwtJourneyEnabled())return handleJwtJourney(req,'draft-delete',(await params).id);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const id=draftId.safeParse((await params).id);if(!id.success)return json({error:'بيانات غير صالحة'},400);return await deleteDraft(user,id.data)?json({deleted:true}):json({error:'المسودة غير موجودة'},404)}catch(error){if(['23001','23503'].includes((error as {code?:string}).code||''))return json({error:'لا يمكن حذف مسودة مرتبطة بطلب مراجعة'},409);console.error('Draft delete failed');return json({error:'تعذرت العملية'},503)}
}
