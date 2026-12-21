import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {stageAuthEnabled,stageOrigin,allowedStageOrigin,json,readJson,consumeStagingSigninQuota} from '@/lib/server/drafts';
export const runtime='nodejs';export const dynamic='force-dynamic';
const input=z.object({email:z.string().trim().email().max(254)}).strict();
export async function POST(req:Request){
 if(!stageAuthEnabled())return json({error:'استعادة كلمة السر غير متاحة حاليًا'},503);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{
  if(!await consumeStagingSigninQuota()){const response=json({error:'محاولات كثيرة، حاول لاحقًا'},429);response.headers.set('Retry-After','60');return response}
  const parsed=input.safeParse(await readJson(req));if(!parsed.success)return json({error:'تأكد من البريد الإلكتروني'},400);
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {error}=await client.auth.resetPasswordForEmail(parsed.data.email,{redirectTo:`${stageOrigin()}/account/recovery`});
  if(error){console.error('Password recovery provider rejected request');return json({error:'تعذّر إرسال الطلب، حاول لاحقًا'},503)}
  return json({message:'لو البريد مسجل، هتوصلك رسالة فيها خطوات استعادة كلمة السر.'},202);
 }catch{console.error('Password recovery unavailable');return json({error:'تعذّر إرسال الطلب، حاول لاحقًا'},503)}
}
