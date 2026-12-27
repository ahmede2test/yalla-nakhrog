import {NextRequest} from 'next/server';
import {liveEnabled} from '@/lib/server/live';
import {accountResponse} from '@/lib/server/account-session-client';
import {submissionMediaResponse,submissionMediaExists} from '@/lib/server/place-media';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{submissionId:string}>};
export async function GET(req:NextRequest,{params}:Context){
 if(!liveEnabled())return accountResponse({error:'الخدمة غير مفعّلة'},503);
 const kind=req.nextUrl.searchParams.get('kind');
 return submissionMediaResponse(req,(await params).submissionId,kind==='menu'||kind==='video'?kind:null);
}
export async function HEAD(req:NextRequest,{params}:Context){
 if(!liveEnabled())return accountResponse({exists:false},503);
 const kind=req.nextUrl.searchParams.get('kind');
 return submissionMediaExists(req,(await params).submissionId,kind==='menu'||kind==='video'?kind:null);
}
