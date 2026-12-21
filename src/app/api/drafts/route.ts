import {enabled,authorizeUser,json,readDraft,listDrafts,createDraft} from '@/lib/server/drafts';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 if(!enabled())return json({error:'الخدمة غير مفعّلة'},503);
 try{const user=await authorizeUser(req);if(user instanceof Response)return user;return json({drafts:await listDrafts(user)})}catch{console.error('Draft list failed');return json({error:'تعذرت العملية'},503)}
}
export async function POST(req:Request){
 if(!enabled())return json({error:'الخدمة غير مفعّلة'},503);
 try{const user=await authorizeUser(req);if(user instanceof Response)return user;const data=await readDraft(req);if(!data)return json({error:'بيانات غير صالحة'},400);return json({draft:await createDraft(user,data)},201)}catch{console.error('Draft create failed');return json({error:'تعذرت العملية'},503)}
}
