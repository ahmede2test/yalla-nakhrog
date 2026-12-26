import {NextRequest} from 'next/server';
import {jwtJourneyEnabled} from '@/lib/server/jwt-journey';
import {liveEnabled} from '@/lib/server/live';
import {liveDraftImages} from '@/lib/server/live-images';
import {jwtImagesEnabled,handleJwtImages} from '@/lib/server/jwt-images';
import {authorizeUser,draftId,json} from '@/lib/server/drafts';
import {placeImagesEnabled,readPlaceImage,listPlaceImages,addPlaceImage} from '@/lib/server/place-images';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:Context){if(liveEnabled())return liveDraftImages(req,'list',(await params).id);if(jwtImagesEnabled())return handleJwtImages(req,'list',(await params).id);if(jwtJourneyEnabled()||!placeImagesEnabled())return json({error:'الخدمة غير مفعّلة'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const id=draftId.safeParse((await params).id);if(!id.success)return json({error:'بيانات غير صالحة'},400);return json({images:await listPlaceImages(user,id.data)})}catch{console.error('Image list failed');return json({error:'تعذرت العملية'},503)}}
export async function POST(req:NextRequest,{params}:Context){if(liveEnabled())return liveDraftImages(req,'create',(await params).id);if(jwtImagesEnabled())return handleJwtImages(req,'create',(await params).id);if(jwtJourneyEnabled()||!placeImagesEnabled())return json({error:'الخدمة غير مفعّلة'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const id=draftId.safeParse((await params).id);if(!id.success)return json({error:'بيانات غير صالحة'},400);const image=await readPlaceImage(req);if(!image)return json({error:'اختر صورة JPEG أو PNG سليمة بحجم لا يزيد عن ٣ ميجابايت'},400);return json({image:await addPlaceImage(user,id.data,image)},201)}catch(error){const code=(error as {code?:string}).code;if(code==='23514')return json({error:'الحد الأقصى أربع صور لكل مسودة'},409);if(code==='42501'||code==='23503')return json({error:'المسودة غير متاحة'},404);console.error('Image upload failed');return json({error:'تعذرت العملية'},503)}}
