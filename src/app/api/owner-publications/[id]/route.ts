import {jwtJourneyEnabled,handleJwtJourney} from '@/lib/server/jwt-journey';
import {authorizeUser,draftId,json} from '@/lib/server/drafts';
import {ownerPublicationEnabled,unpublishOwn} from '@/lib/server/owner-publication';
import {NextRequest} from 'next/server';
import {liveEnabled,handleLiveJourney} from '@/lib/server/live';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(liveEnabled())return handleLiveJourney(req,'publication-unpublish',(await params).id);
 if(!ownerPublicationEnabled())return json({error:'الخدمة غير مفعّلة'},503);
 if(jwtJourneyEnabled())return handleJwtJourney(req,'publication-unpublish',(await params).id);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const id=draftId.safeParse((await params).id);if(!id.success)return json({error:'بيانات غير صالحة'},400);return await unpublishOwn(user,id.data)?json({unpublished:true}):json({error:'المكان غير متاح'},404)}catch{console.error('Owner unpublish failed');return json({error:'تعذرت العملية'},503)}
}
