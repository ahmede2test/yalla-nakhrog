import {authorizeUser,json} from '@/lib/server/drafts';
import {editorialEnabled,editorialQueue} from '@/lib/server/editorial';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(req:Request){if(!editorialEnabled())return json({error:'الخدمة غير مفعّلة'},503);try{const user=await authorizeUser(req);if(user instanceof Response)return user;const submissions=await editorialQueue(user);return submissions===null?json({error:'غير مصرح'},403):json({submissions})}catch{console.error('Editorial review queue failed');return json({error:'تعذرت العملية'},503)}}
