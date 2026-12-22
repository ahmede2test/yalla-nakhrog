import {z} from 'zod';
import {json} from '@/lib/server/drafts';
import {ownerPublicDetail,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 if(!reviewedCatalogPreviewEnabled())return json({error:'الخدمة غير مفعّلة'},503);
 const id=z.string().uuid().safeParse((await params).id);
 if(!id.success)return json({error:'المكان غير متاح'},404);
 try{const place=await ownerPublicDetail(id.data);return place?json({place}):json({error:'المكان غير متاح'},404)}catch{console.error('Reviewed place lookup failed');return json({error:'تعذرت العملية'},503)}
}
