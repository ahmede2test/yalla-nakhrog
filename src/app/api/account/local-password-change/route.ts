import {validNewPassword} from '@/lib/new-password.cjs';
import {providerFetch} from '@/lib/server/provider-fetch';
import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {Pool} from 'pg';
import {z} from 'zod';
import {allowedStageOrigin,deleteStagingSession,json,readJson,stageCookieName,verifiedSession} from '@/lib/server/drafts';
import {localCandidateAuthEnabled} from '@/lib/server/local-candidate-auth-gate.cjs';
import {makeSupabasePasswordAdapter} from '../../../../../experiments/production-candidate/supabase-password-adapter.cjs';
import {makePasswordDatabaseAdapter} from '../../../../../experiments/production-candidate/password-database-adapter.cjs';
import {changeRequiredPassword} from '../../../../../experiments/production-candidate/password-change-orchestration.cjs';
import {makeObservedDatabaseAdapter,changeObservedPassword} from '../../../../../experiments/production-observed-core/password-orchestration.cjs';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// LOCAL FAKE SERVICES ONLY. Not a production password-change API: there is no
// production role, real MFA/CAPTCHA integration, rate limiting or live review.
const input=z.object({currentPassword:z.string().min(1).max(128),newPassword:z.string().refine(validNewPassword),captchaTokens:z.tuple([z.string().min(1).max(2048),z.string().min(1).max(2048)])}).strict().refine(x=>x.captchaTokens[0]!==x.captchaTokens[1]);
let fixturePool:Pool|undefined;
function pool(){
 if(!fixturePool){const target=new URL(process.env.DATABASE_URL!);for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])target.searchParams.delete(key);
  fixturePool=new Pool({connectionString:target.toString(),ssl:{rejectUnauthorized:true},max:2,connectionTimeoutMillis:3000,idleTimeoutMillis:10000,statement_timeout:5000});}
 return fixturePool;
}
function responseError(code:string,status:number){
 const message=code==='INVALID_PASSWORD'?'كلمة السر الجديدة غير صالحة أو مطابقة للحالية.':code==='CURRENT_PASSWORD_INVALID'?'تعذّر التحقق من كلمة السر الحالية.':code==='CHANGE_UNCONFIRMED'?'تعذّر التأكد من التغيير. لا تكرر المحاولة؛ تواصل مع المسؤول.':'الخدمة التجريبية غير متاحة.';
 return json({error:message,code},status);
}
export async function GET(req:Request){
 if(!localCandidateAuthEnabled(process.env))return json({error:'غير متاح'},404);
 try{
  const session=await verifiedSession(req);if(!session)return responseError('NOT_AUTHENTICATED',401);
  const query=process.env.LOCAL_FIXTURE_OBSERVED_CORE==='true'?'select must_change from app.accounts where user_id=$1::uuid':'select must_change from yn_owner_candidate.password_gate where user_id=$1::uuid';
  const result=await pool().query(query,[session.userId]);
  if(result.rowCount!==1||typeof result.rows[0].must_change!=='boolean')return responseError('UNAVAILABLE',503);
  return json({mustChange:result.rows[0].must_change});
 }catch{return responseError('UNAVAILABLE',503)}
}
export async function POST(req:Request){
 if(!localCandidateAuthEnabled(process.env))return json({error:'غير متاح'},404);
 if(!allowedStageOrigin(req))return json({error:'الطلب غير مسموح'},403);
 try{
  const siteSession=await verifiedSession(req);if(!siteSession)return responseError('NOT_AUTHENTICATED',401);
  const parsed=input.safeParse(await readJson(req));if(!parsed.success)return responseError('INVALID_PASSWORD',400);
  const url=process.env.SUPABASE_URL!,key=process.env.SUPABASE_PUBLISHABLE_KEY!;
  // Get the email from the verified provider, never from the request body.
  const providerClient=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
  const {data,error}=await providerClient.auth.getUser(siteSession.accessToken);
  if(error||data.user?.id!==siteSession.userId||!data.user.email)return responseError('NOT_AUTHENTICATED',401);
  const challenges=[...parsed.data.captchaTokens];
  const provider=makeSupabasePasswordAdapter({url,publishableKey:key,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>challenges.shift()||''});
  const query=async(sql:string,params:unknown[])=>pool().query(sql,params);
  const changeInput={principal:{userId:siteSession.userId,email:data.user.email},currentPassword:parsed.data.currentPassword,newPassword:parsed.data.newPassword};
  const outcome=process.env.LOCAL_FIXTURE_OBSERVED_CORE==='true'
   ?await changeObservedPassword(changeInput,{...provider,...makeObservedDatabaseAdapter({provider,query})})
   :await changeRequiredPassword(changeInput,{...provider,...makePasswordDatabaseAdapter({provider,query})});
  const clear=outcome.status===200||outcome.error==='CHANGE_UNCONFIRMED';
  let cleanupFailed=false;if(clear){try{await deleteStagingSession(req)}catch{cleanupFailed=true}}
  const result=cleanupFailed?responseError('CHANGE_UNCONFIRMED',503):outcome.status===200?json({message:'تم التغيير في الاختبار المحلي فقط. سجّل الدخول من جديد.'}):responseError(outcome.error||'UNAVAILABLE',outcome.status);
  if(clear)result.headers.append('Set-Cookie',`${stageCookieName}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`);
  return result;
 }catch{return responseError('UNAVAILABLE',503)}
}
