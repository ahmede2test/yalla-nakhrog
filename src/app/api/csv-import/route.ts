import {NextRequest} from 'next/server';
import {json} from '@/lib/server/drafts';
import {liveEnabled,handleLiveCsvImport} from '@/lib/server/live';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function POST(req:NextRequest){
 if(!liveEnabled())return json({error:'استيراد CSV غير مفعّل'},503);
 return handleLiveCsvImport(req);
}
