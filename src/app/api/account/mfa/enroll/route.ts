import 'server-only';
import {NextRequest} from 'next/server';
import {accountResponse} from '@/lib/server/account-session-client';
import {mfaSession} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Starts TOTP enrollment for the signed-in user. The factor stays
// unverified until the user confirms a code from their authenticator app
// through /api/account/mfa/verify. Refused when a verified factor already
// exists, so enrollment can never silently replace an active factor.
export async function POST(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const factors=await session.client.auth.mfa.listFactors();
  const verified=(factors.data?.totp??[]).filter(f=>f.status==='verified');
  if(verified.length)return accountResponse({error:'التحقق بخطوتين مفعّل بالفعل على هذا الحساب'},409);
  const enrolled=await session.client.auth.mfa.enroll({factorType:'totp'});
  if(enrolled.error||!enrolled.data)return accountResponse({error:'تعذّر بدء التفعيل. حاول لاحقًا.'},503);
  return accountResponse({
   factorId:enrolled.data.id,
   secret:enrolled.data.totp.secret,
   qrCode:enrolled.data.totp.qr_code,
  },200,session.updates);
 }catch{return accountResponse({error:'تعذّر بدء التفعيل. حاول لاحقًا.'},503)}
}
