import {z} from 'zod';
import {authorizeUser,json,readJson,draftId} from '@/lib/server/drafts';
import {publicationEnabled,setPublicationVisibility} from '@/lib/server/editorial';
export const runtime='nodejs';export const dynamic='force-dynamic';
const input=z.object({visible:z.boolean()}).strict();
export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){if(!publicationEnabled())return json({error:'النشر غير مفعّل'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const id=draftId.safeParse((await params).id);const data=input.safeParse(await readJson(req));if(!id.success||!data.success)return json({error:'بيانات غير صالحة'},400);return await setPublicationVisibility(user,id.data,data.data.visible)?json({updated:true}):json({error:'المكان غير متاح'},404)}catch(e){if((e as {code?:string}).code==='42501')return json({error:'غير مصرح'},403);console.error('Visibility update failed');return json({error:'تعذرت العملية'},503)}}
