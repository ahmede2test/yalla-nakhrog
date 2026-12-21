import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {stageAuthEnabled,allowedStageOrigin,stageCookieName,json,readJson,verifiedUser,consumeStagingSigninQuota,createStagingSession,deleteStagingSession} from '@/lib/server/drafts';
export const runtime='nodejs';export const dynamic='force-dynamic';
const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(128)}).strict();
function cookie(value:string,age:number){return `${stageCookieName}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`}
export async function GET(req:Request){if(!stageAuthEnabled())return json({error:'دخول الاختبار غير مفعّل'},503);try{return json({authenticated:!!await verifiedUser(req)})}catch{return json({error:'تعذّر التحقق'},503)}}
export async function POST(req:Request){
 if(!stageAuthEnabled())return json({error:'دخول الاختبار غير مفعّل'},503);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{
  if(!await consumeStagingSigninQuota()){const response=json({error:'محاولات كثيرة، حاول لاحقًا'},429);response.headers.set('Retry-After','60');return response}
  const data=credentials.safeParse(await readJson(req));if(!data.success)return json({error:'بيانات الدخول غير صالحة'},400);
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data:result,error}=await client.auth.signInWithPassword(data.data);
  const token=result.session?.access_token;
  if(error||!token||!/^[A-Za-z0-9._-]{1,4096}$/.test(token))return json({error:'تعذّر تسجيل الدخول'},401);
  const seconds=Math.min(Math.max(0,Number(result.session?.expires_in)||0),900);
  if(!seconds)return json({error:'تعذّر تسجيل الدخول'},401);
  const handle=await createStagingSession(token,seconds);
  const response=json({authenticated:true});response.headers.append('Set-Cookie',cookie(handle,seconds));return response;
 }catch{console.error('Staging sign-in failed');return json({error:'تعذّر تسجيل الدخول'},503)}
}
export async function DELETE(req:Request){
 if(!stageAuthEnabled())return json({error:'دخول الاختبار غير مفعّل'},503);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{await deleteStagingSession(req);const response=json({authenticated:false});response.headers.append('Set-Cookie',cookie('',0));return response}catch{console.error('Staging sign-out failed');return json({error:'تعذّر تسجيل الخروج'},503)}
}
