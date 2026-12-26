import {NextRequest} from 'next/server';
import {jwtJourneyEnabled} from '@/lib/server/jwt-journey';
import {liveEnabled} from '@/lib/server/live';
import {liveDraftImage} from '@/lib/server/live-images';
import {jwtImagesEnabled,handleJwtImages} from '@/lib/server/jwt-images';
import {authorizeUser,draftId,json} from '@/lib/server/drafts';
import {placeImagesEnabled,getPlaceImage,deletePlaceImage} from '@/lib/server/place-images';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string;imageId:string}>};
async function ids(ctx:Context){const {id,imageId}=await ctx.params;return draftId.safeParse(id).success&&draftId.safeParse(imageId).success?{id,imageId}:null}
export async function GET(req:NextRequest,ctx:Context){if(liveEnabled()){const {id,imageId}=await ctx.params;return liveDraftImage(req,'get',id,imageId)}if(jwtImagesEnabled()){const {id,imageId}=await ctx.params;return handleJwtImages(req,'get',id,imageId)}if(jwtJourneyEnabled()||!placeImagesEnabled())return json({error:'الخدمة غير مفعّلة'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const data=await ids(ctx);if(!data)return json({error:'بيانات غير صالحة'},400);const image=await getPlaceImage(user,data.id,data.imageId);if(!image)return json({error:'الصورة غير متاحة'},404);return new Response(new Uint8Array(image),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}})}catch{console.error('Image read failed');return json({error:'تعذرت العملية'},503)}}
export async function DELETE(req:NextRequest,ctx:Context){if(liveEnabled()){const {id,imageId}=await ctx.params;return liveDraftImage(req,'remove',id,imageId)}if(jwtImagesEnabled()){const {id,imageId}=await ctx.params;return handleJwtImages(req,'delete',id,imageId)}if(jwtJourneyEnabled()||!placeImagesEnabled())return json({error:'الخدمة غير مفعّلة'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const data=await ids(ctx);if(!data)return json({error:'بيانات غير صالحة'},400);return await deletePlaceImage(user,data.id,data.imageId)?json({deleted:true}):json({error:'الصورة غير متاحة'},404)}catch{console.error('Image deletion failed');return json({error:'تعذرت العملية'},503)}}
