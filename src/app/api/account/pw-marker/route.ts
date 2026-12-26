import 'server-only';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {createClient} from '@supabase/supabase-js';
import {readJson} from '@/lib/server/drafts';
import {accountConfiguration,accountResponse,pwChangeMarkerSet} from '@/lib/server/account-session-client';
import {providerFetch} from '@/lib/server/provider-fetch';
import {liveRpcState} from '@/lib/server/live';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Grants the short-lived completion marker after a password change that
// happened outside this site's change form: the recovery flow talks to
// Supabase Auth directly from the browser, so it cannot set the HttpOnly
// marker itself. The caller presents the access token of the session that
// performed the change; we verify it against the provider and require the
// account to currently be must_change (a completed password change
// re-locks the account via the database trigger). The marker alone
// unlocks nothing — completion still requires the database check in
// yn_complete_password_change on the next fresh login, and after the
// database guard migration a SQL-assigned temporary password leaves
// pw_changed_at null so completion stays impossible. Best effort for the
// recovery page: if this fails, the user simply uses the change gate.
const input=z.object({accessToken:z.string().min(20).max(4096)}).strict();
export async function POST(req:NextRequest){
 const config=accountConfiguration(req);if(!config)return accountResponse({error:'الخدمة غير متاحة'},503);
 if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
 try{
  const data=input.safeParse(await readJson(req));
  if(!data.success)return accountResponse({error:'بيانات غير صالحة'},400);
  const client=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
  const checked=await client.auth.getUser(data.data.accessToken);
  if(checked.error||!checked.data.user)return accountResponse({error:'يلزم تسجيل الدخول'},401);
  const state=await liveRpcState(data.data.accessToken);
  if(!state.must_change)return accountResponse({error:'الحساب مفعّل بالفعل'},409);
  return accountResponse({markerSet:true},200,[pwChangeMarkerSet]);
 }catch{return accountResponse({error:'تعذّر التحقق من الجلسة'},503)}
}
