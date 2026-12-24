import {validNewPassword} from '@/lib/new-password.cjs';
import {providerFetch} from '@/lib/server/provider-fetch';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {registrationEnabled,stageOrigin,allowedStageOrigin,json,readJson,consumeStagingSigninQuota} from '@/lib/server/drafts';
export const runtime='nodejs';export const dynamic='force-dynamic';
// Closed until email verification, abuse controls and real Auth have been reviewed.
const registration=z.object({email:z.string().trim().email().max(254),password:z.string().refine(validNewPassword),captchaToken:z.string().min(1).max(2048)}).strict();
const uncertain='تعذّر التأكد من وصول طلب التسجيل. راجع بريدك وانتظر قليلًا قبل إعادة المحاولة.';
export async function POST(req:Request){
 if(!registrationEnabled())return json({error:'إنشاء الحسابات غير متاح حاليًا'},503);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{
  if(!await consumeStagingSigninQuota()){const response=json({error:'محاولات كثيرة، حاول لاحقًا'},429);response.headers.set('Retry-After','60');return response}
  const value=registration.safeParse(await readJson(req));if(!value.success)return json({error:'تأكد من البريد وكلمة السر؛ استخدم ١٢ حرفًا على الأقل وبحد أقصى ٧٢ بايت'},400);
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
  const {data,error}=await client.auth.signUp({email:value.data.email,password:value.data.password,options:{captchaToken:value.data.captchaToken,emailRedirectTo:`${stageOrigin()}/account`}});
  if(error){console.error('Registration provider rejected request');return json({error:uncertain},503)}
  // A session here means confirmation was not enforced. Never report that a
  // confirmation message will arrive or return the unexpected session. The
  // provider configuration must be fixed; this check cannot undo signup.
  if(data.session){console.error('Registration returned an unexpected session');return json({error:uncertain},503)}
  // Do not return a user, session, token, or account-existence indication.
  return json({message:'لو البريد متاح للتسجيل، هتوصلك رسالة لإكمال الخطوات.'},202);
 }catch{console.error('Registration unavailable');return json({error:uncertain},503)}
}
