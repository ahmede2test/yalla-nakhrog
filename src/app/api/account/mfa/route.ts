import 'server-only';
import {NextRequest} from 'next/server';
import {accountResponse} from '@/lib/server/account-session-client';
import {mfaSession} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// MFA status for the signed-in account dashboard: TOTP factors and the
// current/next assurance level of this session.
export async function GET(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const [factors,aal]=await Promise.all([
   session.client.auth.mfa.listFactors(),
   session.client.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if(factors.error)return accountResponse({error:'تعذّر قراءة حالة التحقق بخطوتين'},503);
  const list=(factors.data?.totp??[]).map(f=>({id:f.id,status:f.status,createdAt:f.created_at}));
  return accountResponse({
   factors:list,
   currentLevel:aal.data?.currentLevel??'aal1',
   nextLevel:aal.data?.nextLevel??'aal1',
  },200,session.updates);
 }catch{return accountResponse({error:'تعذّر قراءة حالة التحقق بخطوتين'},503)}
}
