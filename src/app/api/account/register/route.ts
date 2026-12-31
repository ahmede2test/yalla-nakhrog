import {validNewPassword} from '@/lib/new-password.cjs';
import {providerFetch} from '@/lib/server/provider-fetch';
import {createClient} from '@supabase/supabase-js';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {registrationEnabled,stageOrigin,allowedStageOrigin,json,readJson,consumeStagingSigninQuota} from '@/lib/server/drafts';
import {accountClient,accountConfiguration,accountResponse} from '@/lib/server/account-session-client';
import {liveEnabled} from '@/lib/server/live';
export const runtime='nodejs';export const dynamic='force-dynamic';
const registration=z.object({email:z.string().trim().email().max(254),password:z.string().refine(validNewPassword),captchaToken:z.string().min(1).max(2048).optional(),username:z.string().trim().min(2).max(40).optional(),displayName:z.string().trim().min(2).max(60).optional(),accountType:z.enum(['visitor','owner']).optional()}).strict();
const uncertain='تعذّر التأكد من وصول طلب التسجيل. راجع بريدك وانتظر قليلًا قبل إعادة المحاولة.';
export async function POST(req:NextRequest){
 // Live self-signup: Supabase Auth signUp. New accounts are owners with
 // must_change=false (database trigger default for self-signup) and still
 // cannot publish anything without an admin-approved review.
 if(liveEnabled()&&process.env.ACCOUNT_SIGNUP_ENABLED==='true'){
  const config=accountConfiguration(req);
  if(!config)return accountResponse({error:'إنشاء الحسابات غير متاح حاليًا'},503);
  if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
  try{
   const value=registration.safeParse(await readJson(req));
   if(!value.success)return accountResponse({error:'تأكد من البريد وكلمة السر؛ استخدم ١٢ حرفًا على الأقل وبحد أقصى ٧٢ بايت'},400);
   const {client,updates}=accountClient(req,config);
   const {data,error}=await client.auth.signUp({email:value.data.email,password:value.data.password,options:{emailRedirectTo:`${config.origin}/account`,data:{...(value.data.username?{username:value.data.username}:{}),...(value.data.displayName?{full_name:value.data.displayName,name:value.data.displayName}:{}),...(value.data.accountType?{account_type:value.data.accountType}:{})},...((value.data.captchaToken)?{captchaToken:value.data.captchaToken}:{})}});
   if(error){
    // Log only the provider error code/status (never email or password) so
    // signup failures stay diagnosable from server logs.
    console.error('Live registration rejected',error.code??'',error.status??'');
    if(error.code==='user_already_exists')return accountResponse({error:'البريد ده مسجل عندنا بالفعل. جرّب تسجيل الدخول، أو استخدم «نسيت كلمة السر» لو نسيتها.'},409,updates);
    if(error.code==='weak_password')return accountResponse({error:'كلمة السر ضعيفة. اختار كلمة سر من ١٢ حرفًا على الأقل فيها حروف وأرقام ورموز.'},400,updates);
    if(error.status===429||(error.code??'').includes('rate_limit'))return accountResponse({error:'محاولات كثيرة دلوقتي. استنى شوية وجرّب تاني.'},429,updates);
    if(error.code==='validation_failed')return accountResponse({error:'تأكد من صحة البريد الإلكتروني وكلمة السر، ثم جرّب تاني.'},400,updates);
    return accountResponse({error:uncertain},503,updates);
   }
   if(data.session){
    // Confirmation disabled at the provider for this deployment: the user is
    // signed in immediately and cookies are set on this response.
    return accountResponse({message:'تم إنشاء الحساب وتسجيل دخولك. تقدر تضيف مكانك من مساحة صاحب المكان.',authenticated:true},201,updates);
   }
   return accountResponse({message:'لو البريد متاح للتسجيل، هتوصلك رسالة لإكمال الخطوات.'},202,updates);
  }catch(err){console.error('Live registration unavailable',err instanceof Error?err.name:'unknown');return accountResponse({error:uncertain},503)}
 }
 if(!registrationEnabled())return json({error:'إنشاء الحسابات غير متاح حاليًا'},503);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{
  if(!await consumeStagingSigninQuota()){const response=json({error:'محاولات كثيرة، حاول لاحقًا'},429);response.headers.set('Retry-After','60');return response}
  const value=registration.safeParse(await readJson(req));if(!value.success)return json({error:'تأكد من البريد وكلمة السر؛ استخدم ١٢ حرفًا على الأقل وبحد أقصى ٧٢ بايت'},400);
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
  const {data,error}=await client.auth.signUp({email:value.data.email,password:value.data.password,options:{captchaToken:value.data.captchaToken,emailRedirectTo:`${stageOrigin()}/account`}});
  if(error){console.error('Registration provider rejected request');return json({error:uncertain},503)}
  if(data.session){console.error('Registration returned an unexpected session');return json({error:uncertain},503)}
  return json({message:'لو البريد متاح للتسجيل، هتوصلك رسالة لإكمال الخطوات.'},202);
 }catch{console.error('Registration unavailable');return json({error:uncertain},503)}
}
