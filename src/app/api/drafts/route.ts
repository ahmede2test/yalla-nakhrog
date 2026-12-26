import {observedJourneyEnabled,handleObservedJourney} from '@/lib/server/observed-journey';
import {jwtJourneyEnabled,handleJwtJourney} from '@/lib/server/jwt-journey';
import {enabled,authorizeUser,json,readDraft,listDrafts,createDraft} from '@/lib/server/drafts';
import {NextRequest} from 'next/server';
import {liveEnabled,handleLiveJourney} from '@/lib/server/live';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 if(liveEnabled())return handleLiveJourney(req,'draft-list');
 if(!enabled())return json({error:'الخدمة غير مفعّلة'},503);
 if(observedJourneyEnabled())return handleObservedJourney(req,'draft-list');if(jwtJourneyEnabled())return handleJwtJourney(req,'draft-list');try{const user=await authorizeUser(req);if(user instanceof Response)return user;return json({drafts:await listDrafts(user)})}catch{console.error('Draft list failed');return json({error:'تعذرت العملية'},503)}
}
export async function POST(req:NextRequest){
 if(liveEnabled())return handleLiveJourney(req,'draft-create');
 if(!enabled())return json({error:'الخدمة غير مفعّلة'},503);
 if(observedJourneyEnabled())return handleObservedJourney(req,'draft-create');if(jwtJourneyEnabled())return handleJwtJourney(req,'draft-create');try{const user=await authorizeUser(req);if(user instanceof Response)return user;const data=await readDraft(req);if(!data)return json({error:'بيانات غير صالحة'},400);return json({draft:await createDraft(user,data)},201)}catch(error){const e=error as {code?:string;constraint?:string};if(e.code==='P0001'&&e.constraint==='owner_draft_quota')return json({error:'وصلت للحد الأقصى للمسودات. احذف مسودة غير مرتبطة بطلب قبل إضافة أخرى.'},409);console.error('Draft create failed');return json({error:'تعذرت العملية'},503)}
}
