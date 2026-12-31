import {NextRequest} from 'next/server';
import {accountResponse} from '@/lib/server/account-session-client';
import {mfaSession} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';

// تحويل حساب الزائر لصاحب مكان (خدمة ذاتية) — بيزوّد صلاحية إضافة الأماكن.
export async function POST(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const {data,error}=await session.client.rpc('yn_become_owner');
  if(error)return accountResponse({error:'تعذّر تحويل الحساب'},503,session.updates);
  const role=(data as {role?:string}|null)?.role;
  return accountResponse({ok:true,role:role==='admin'?'admin':role==='owner'?'owner':'visitor'},200,session.updates);
 }catch{return accountResponse({error:'تعذّر تحويل الحساب'},503)}
}
