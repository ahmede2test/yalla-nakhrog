import 'server-only';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {readJson} from '@/lib/server/drafts';
import {accountResponse} from '@/lib/server/account-session-client';
import {mfaSession,mfaStepUpRequired} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Verifies a 6-digit TOTP code. Used for both enrollment confirmation
// (factorId of the new unverified factor) and login step-up (no factorId:
// the first verified factor is challenged). A successful verification
// returns the refreshed aal2 session cookies via `updates`.
const input=z.object({
 code:z.string().trim().regex(/^\d{6}$/),
 factorId:z.string().uuid().optional(),
 challengeId:z.string().uuid().optional(),
}).strict();
export async function POST(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const data=input.safeParse(await readJson(req));
  if(!data.success)return accountResponse({error:'أدخل الكود المكوّن من ٦ أرقام'},400);
  let factorId=data.data.factorId;
  if(!factorId){
   const factors=await session.client.auth.mfa.listFactors();
   const totp=factors.data?.totp??[];
   factorId=(totp.find(f=>f.status==='verified')??totp[0])?.id;
   if(!factorId)return accountResponse({error:'التحقق بخطوتين غير مفعّل على هذا الحساب'},409);
  }
  let challengeId=data.data.challengeId;
  if(!challengeId){
   const challenge=await session.client.auth.mfa.challenge({factorId});
   if(challenge.error||!challenge.data)return accountResponse({error:'تعذّر إنشاء تحدٍّ للتحقق. حاول لاحقًا.'},503);
   challengeId=challenge.data.id;
  }
  const verified=await session.client.auth.mfa.verify({factorId,challengeId,code:data.data.code});
  if(verified.error||!verified.data?.user)return accountResponse({error:'الكود غير صحيح أو انتهى. أدخل الكود الجديد من تطبيق المصادقة.'},401);
  const stepUpStillRequired=await mfaStepUpRequired(session.client);
  return accountResponse({verified:true,mfaRequired:stepUpStillRequired},200,session.updates);
 }catch{return accountResponse({error:'تعذّر التحقق من الكود. حاول لاحقًا.'},503)}
}
