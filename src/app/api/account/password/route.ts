import 'server-only';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {validNewPassword} from '@/lib/new-password.cjs';
import {readJson} from '@/lib/server/drafts';
import {accountClient,accountConfiguration,accountResponse,accountResponseClearingSession,pwChangeMarkerSet,freshSession} from '@/lib/server/account-session-client';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Enabled when the live account configuration exists. The provider enforces
// current_password (security_update_password_require_current_password), the
// database trigger revokes sessions and re-locks the account, and unlocking
// only happens through yn_complete_password_change on a fresh login that
// carries the short-lived marker cookie set below — the only place it is
// set — so a temporary password set directly in the database (which also
// advances pw_changed_at) can never unlock the account on its own.
const PASSWORD_CHANGE_READY=true;
const input=z.object({currentPassword:z.string().min(1).max(128),newPassword:z.string().refine(validNewPassword)}).strict().refine(x=>x.currentPassword!==x.newPassword);
const uncertain={error:'تعذّر التأكد من تغيير كلمة السر. لا تكرر المحاولة؛ تواصل مع المسؤول.',code:'CHANGE_UNCONFIRMED'};
export async function POST(req:NextRequest){
 if(!PASSWORD_CHANGE_READY)return accountResponse({error:'تغيير كلمة السر غير متاح حاليًا'},404);
 const config=accountConfiguration(req);if(!config)return accountResponse({error:'الخدمة غير متاحة'},503);
 if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
 try{
  const data=input.safeParse(await readJson(req));
  if(!data.success)return accountResponse({error:'تأكد من كلمة السر الحالية والجديدة'},400);
  const {client,updates}=accountClient(req,config);
  const fresh=await freshSession(client);
  if(!fresh)return accountResponse({error:'يلزم تسجيل الدخول'},401,updates);
  const checked=await client.auth.getUser(fresh.access_token);
  if(checked.error||!checked.data.user)return accountResponse({error:'يلزم تسجيل الدخول'},401,updates);
  // Production must enforce current_password at the provider, not only here.
  // The existing database trigger invalidates sessions on password update.
  // A failure or network interruption may still mean the change committed.
  try{
   const changed=await client.auth.updateUser({current_password:data.data.currentPassword,password:data.data.newPassword});
   if(changed.error||changed.data.user?.id!==checked.data.user.id)return accountResponseClearingSession(req,uncertain,503,updates);
   // This does not unlock must_change by itself. Finalization requires an
   // independently verified fresh login plus the marker set here, which the
   // session route consumes exactly once when attempting completion.
   return accountResponseClearingSession(req,{passwordChanged:true,accessGranted:false,message:'تغيّرت كلمة السر. سجّل الدخول من جديد لاستكمال التحقق.'},200,[...updates,pwChangeMarkerSet]);
  }catch{return accountResponseClearingSession(req,uncertain,503,updates)}
 }catch{return accountResponse({error:'الخدمة غير متاحة'},503)}
}
