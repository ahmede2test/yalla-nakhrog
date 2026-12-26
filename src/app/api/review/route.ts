import {observedJourneyEnabled,handleObservedJourney} from '@/lib/server/observed-journey';
import {jwtJourneyEnabled,handleJwtJourney} from '@/lib/server/jwt-journey';
import {json,authorizeUser} from '@/lib/server/drafts';
import {reviewEnabled,reviewQueue} from '@/lib/server/reviews';
import {NextRequest} from 'next/server';
import {liveEnabled,handleLiveJourney} from '@/lib/server/live';
export const runtime='nodejs'; export const dynamic='force-dynamic';
export async function GET(req:NextRequest){if(liveEnabled())return handleLiveJourney(req,'review-list');if(!reviewEnabled())return json({error:'الخدمة غير مفعّلة'},503);if(observedJourneyEnabled())return handleObservedJourney(req,'review-list');if(jwtJourneyEnabled())return handleJwtJourney(req,'review-list');try{const user=await authorizeUser(req);if(user instanceof Response)return user;const queue=await reviewQueue(user);return queue===null?json({error:'غير مصرح'},403):json({submissions:queue})}catch{console.error('Review queue failed');return json({error:'تعذرت العملية'},503)}}
