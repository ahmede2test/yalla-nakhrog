import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {stageAuthEnabled,stagingLoginEnabled,stagingLoginCaptchaRequired,allowedStageOrigin,stageCookieName,json,readJson,verifiedUser,consumeStagingSigninQuota,signinStartedAt,createStagingSession,deleteStagingSession} from '@/lib/server/drafts';
export const runtime='nodejs';export const dynamic='force-dynamic';
const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(128),captchaToken:z.string().min(1).max(2048).optional()}).strict();
function cookie(value:string,age:number){return `${stageCookieName}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`}
export async function GET(req:Request){if(!stageAuthEnabled())return json({error:'دخول الاختبار غير مفعّل'},503);try{return json({authenticated:!!await verifiedUser(req)})}catch{return json({error:'تعذّر التحقق'},503)}}
export async function POST(req:Request){
 if(!stagingLoginEnabled())return json({error:'دخول الاختبار غير مفعّل'},503);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{
  if(!await consumeStagingSigninQuota()){const response=json({error:'محاولات كثيرة، حاول لاحقًا'},429);response.headers.set('Retry-After','60');return response}
  const data=credentials.safeParse(await readJson(req));if(!data.success||(stagingLoginCaptchaRequired()&&!data.data.captchaToken))return json({error:'بيانات الدخول غير صالحة'},400);
  const startedAt=await signinStartedAt();
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(5000)})}});
  const {data:result,error}=await client.auth.signInWithPassword({email:data.data.email,password:data.data.password,...(stagingLoginCaptchaRequired()?{options:{captchaToken:data.data.captchaToken}}:{})});
  if(error){
   if(error.code==='invalid_credentials'||error.code==='email_not_confirmed')return json({error:'تعذّر تسجيل الدخول'},401);
   console.error('Identity provider sign-in unavailable');return json({error:'خدمة الحسابات غير متاحة حاليًا، حاول لاحقًا'},503);
  }
  const token=result.session?.access_token;
  if(!token||!z.string().uuid().safeParse(result.user?.id).success||!/^[A-Za-z0-9._-]{1,4096}$/.test(token))return json({error:'تعذّر تسجيل الدخول'},401);
  const seconds=Math.min(Math.max(0,Number(result.session?.expires_in)||0),900);
  if(!seconds)return json({error:'تعذّر تسجيل الدخول'},401);
  const handle=await createStagingSession(token,seconds,result.user!.id,startedAt);
  const response=json({authenticated:true});response.headers.append('Set-Cookie',cookie(handle,seconds));return response;
 }catch{console.error('Staging sign-in failed');return json({error:'تعذّر تسجيل الدخول'},503)}
}
export async function DELETE(req:Request){
 if(!stageAuthEnabled())return json({error:'دخول الاختبار غير مفعّل'},503);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{
  const token=await deleteStagingSession(req);let providerRevoked:boolean|null=null;
  if(token){try{const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(5000)})}});const {error}=await client.auth.admin.signOut(token,'local');providerRevoked=!error;if(error)console.error('Identity provider sign-out failed')}catch{providerRevoked=false;console.error('Identity provider sign-out unavailable')}}
  const response=json({authenticated:false,providerRevoked});response.headers.append('Set-Cookie',cookie('',0));return response;
 }catch{console.error('Site sign-out failed');return json({error:'تعذّر تسجيل الخروج من الموقع، حاول مجددًا'},503)}
}
