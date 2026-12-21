import {z} from 'zod';
import {authorizeUser,json,readJson} from '@/lib/server/drafts';
import {publicationEnabled,publicationQueue,publishSubmission} from '@/lib/server/editorial';
export const runtime='nodejs';export const dynamic='force-dynamic';
const input=z.object({submissionId:z.string().uuid()}).strict();
export async function GET(req:Request){if(!publicationEnabled())return json({error:'النشر غير مفعّل'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;return json({submissions:await publicationQueue(user)})}catch(e){if((e as {code?:string}).code==='42501')return json({error:'غير مصرح'},403);console.error('Publication queue failed');return json({error:'تعذرت العملية'},503)}}
export async function POST(req:Request){if(!publicationEnabled())return json({error:'النشر غير مفعّل'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const data=input.safeParse(await readJson(req));if(!data.success)return json({error:'بيانات غير صالحة'},400);return json({id:await publishSubmission(user,data.data.submissionId)},201)}catch(e){const code=(e as {code?:string}).code;if(code==='23505')return json({error:'المكان منشور بالفعل'},409);if(code==='42501'||code==='23503')return json({error:'الطلب غير متاح للنشر'},403);console.error('Publication failed');return json({error:'تعذرت العملية'},503)}}
