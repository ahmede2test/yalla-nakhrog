import {observedJourneyEnabled,handleObservedJourney} from '@/lib/server/observed-journey';
import {jwtJourneyEnabled,handleJwtJourney} from '@/lib/server/jwt-journey';
import {json,authorizeUser,readJson,draftId} from '@/lib/server/drafts';
import {reviewEnabled,decisionInput,decideSubmission} from '@/lib/server/reviews';
import {NextRequest} from 'next/server';
import {liveEnabled,handleLiveJourney} from '@/lib/server/live';
export const runtime='nodejs'; export const dynamic='force-dynamic';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){if(liveEnabled())return handleLiveJourney(req,'review-decide',(await params).id);if(!reviewEnabled())return json({error:'الخدمة غير مفعّلة'},503);if(observedJourneyEnabled())return handleObservedJourney(req,'review-decide',(await params).id);if(jwtJourneyEnabled())return handleJwtJourney(req,'review-decide',(await params).id);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const id=draftId.safeParse((await params).id);const data=decisionInput.safeParse(await readJson(req));if(!id.success||!data.success)return json({error:'بيانات غير صالحة'},400);const result=await decideSubmission(user,id.data,data.data.decision,data.data.note||'');if(!result.authorized)return json({error:'غير مصرح'},403);return result.submission?json({submission:result.submission}):json({error:'الطلب غير متاح'},404)}catch{console.error('Review decision failed');return json({error:'تعذرت العملية'},503)}}
