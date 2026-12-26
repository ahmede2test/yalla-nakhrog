import {z} from 'zod';
import {json} from '@/lib/server/drafts';
import {catalogEnabled,catalogDetail} from '@/lib/server/catalog';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 if(!catalogEnabled())return json({error:'الدليل الحقيقي غير مفعّل'},503);
 const id=z.string().uuid().safeParse((await params).id);if(!id.success)return json({error:'المكان غير موجود'},404);
 try{const place=await catalogDetail(id.data);return place?json({place}):json({error:'المكان غير متاح'},404)}catch{console.error('Catalog detail read failed');return json({error:'تعذرت العملية'},503)}
}
