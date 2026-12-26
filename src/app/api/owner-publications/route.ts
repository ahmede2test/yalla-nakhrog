import {jwtJourneyEnabled,handleJwtJourney} from '@/lib/server/jwt-journey';
import {authorizeUser,json} from '@/lib/server/drafts';
import {ownerPublicationEnabled,ownPublications} from '@/lib/server/owner-publication';
import {NextRequest} from 'next/server';
import {liveEnabled,handleLiveJourney} from '@/lib/server/live';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 if(liveEnabled())return handleLiveJourney(req,'publication-list');
 if(!ownerPublicationEnabled())return json({error:'الخدمة غير مفعّلة'},503);
 if(jwtJourneyEnabled())return handleJwtJourney(req,'publication-list');try{const user=await authorizeUser(req);if(user instanceof Response)return user;return json({publications:await ownPublications(user)})}catch{console.error('Owner publication list failed');return json({error:'تعذرت العملية'},503)}
}
