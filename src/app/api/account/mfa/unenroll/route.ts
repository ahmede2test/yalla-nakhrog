import 'server-only';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {readJson} from '@/lib/server/drafts';
import {accountResponse} from '@/lib/server/account-session-client';
import {mfaSession} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Removes a TOTP factor from the signed-in user's own account. The
// dashboard requires an explicit two-step confirmation before calling.
const input=z.object({factorId:z.string().uuid()}).strict();
export async function POST(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const data=input.safeParse(await readJson(req));
  if(!data.success)return accountResponse({error:'بيانات غير صالحة'},400);
  const removed=await session.client.auth.mfa.unenroll({factorId:data.data.factorId});
  if(removed.error)return accountResponse({error:'تعذّر إلغاء التحقق بخطوتين. حاول لاحقًا.'},503);
  return accountResponse({unenrolled:true},200,session.updates);
 }catch{return accountResponse({error:'تعذّر إلغاء التحقق بخطوتين. حاول لاحقًا.'},503)}
}
