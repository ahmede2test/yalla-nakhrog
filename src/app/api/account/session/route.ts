import {NextRequest} from 'next/server';
import {z} from 'zod';
import {readJson} from '@/lib/server/drafts';
import {accountClient,accountConfiguration,accountResponse,freshSession,hasPwChangeMarker,pwChangeMarkerClear} from '@/lib/server/account-session-client';
import {liveRpcState,liveTryComplete} from '@/lib/server/live';
import {mfaStepUpRequired} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Live account session backed by Supabase Auth cookies. The state RPC only
// reports role/must_change (plus the signed-in user's own email). Unlocking
// a must_change account happens solely through
// yn_complete_password_change, and only when this login follows a password
// change made through this site: POST /api/account/password sets a
// short-lived marker cookie on success, and only with that marker present
// do we attempt completion. A plain login with a temporary password never
// unlocks the account by itself — not even when the temporary password was
// set directly in the database, which also advances pw_changed_at.
const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(128),captchaToken:z.string().min(1).max(2048).optional(),remember:z.boolean().optional()}).strict();
// «تذكرني» مقفول = كوكي جلسة للمتصفح بس (بدون مدة تخزين).
function dropCookieExpiry(res:Response){const raw=res.headers.getSetCookie?.()??[];if(!raw.length)return res;res.headers.delete('set-cookie');for(const c of raw)res.headers.append('set-cookie',c.replace(/;\s*max-age=\d+/gi,'').replace(/;\s*expires=[^;]+/gi,''));return res}
type Config=NonNullable<ReturnType<typeof accountConfiguration>>;
type SessionState={authenticated:boolean;role?:string;mustChange?:boolean;email?:string;mfaRequired?:boolean};
async function stateFromToken(token:string,email:string|undefined,canComplete:boolean):Promise<{state:SessionState;attempted:boolean}>{
 let attempted=false;
 try{
  let account=await liveRpcState(token);
  if(account.must_change&&canComplete){
   attempted=true;
   if(await liveTryComplete(token)){
    account=await liveRpcState(token);
   }
  }
  return {attempted,state:{authenticated:true,role:account.role,mustChange:account.must_change,...(email?{email}:{})}};
 }catch{
  return {attempted,state:{authenticated:true,...(email?{email}:{})}};
 }
}
async function stateFor(req:NextRequest,config:Config){
 const {client,updates}=accountClient(req,config);
 const session=await freshSession(client);
 if(!session)return {updates,state:null as null|SessionState};
 const checked=await client.auth.getUser(session.access_token);
 if(checked.error||!checked.data.user)return {updates,state:{authenticated:false} as SessionState};
 const {state,attempted}=await stateFromToken(session.access_token,checked.data.user.email,hasPwChangeMarker(req));
 // حساب جوجل من غير كلمة سر: مفيش «كلمة سر مؤقتة» تتغير.
 const providers=Array.isArray(checked.data.user.app_metadata?.providers)?checked.data.user.app_metadata.providers as string[]:[];
 if(state.mustChange&&!providers.includes('email'))state.mustChange=false;
 if(await mfaStepUpRequired(client))state.mfaRequired=true;
 return {updates:attempted?[...updates,pwChangeMarkerClear]:updates,state};
}
export async function GET(req:NextRequest){
 const config=accountConfiguration(req);if(!config)return accountResponse({error:'الحسابات غير متاحة حاليًا'},404);
 try{
  const {state,updates}=await stateFor(req,config);
  if(!state||state.authenticated===false)return accountResponse({authenticated:false},200,updates);
  return accountResponse(state,200,updates);
 }catch{return accountResponse({error:'تعذّر التحقق من الجلسة'},503)}
}
export async function POST(req:NextRequest){
 const config=accountConfiguration(req);if(!config)return accountResponse({error:'الحسابات غير متاحة حاليًا'},404);
 if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
 try{
  const value=credentials.safeParse(await readJson(req));
  if(!value.success)return accountResponse({error:'بيانات الدخول غير صالحة'},400);
  const {client,updates}=accountClient(req,config);
  const {data,error}=await client.auth.signInWithPassword({email:value.data.email,password:value.data.password,...(value.data.captchaToken?{options:{captchaToken:value.data.captchaToken}}:{})});
  if(error||!data.user||!data.session)return accountResponse({error:'تعذّر تسجيل الدخول؛ تأكد من البريد وكلمة السر أو أكّد بريدك أولًا'},401,updates);
  const {state,attempted}=await stateFromToken(data.session.access_token,data.user.email,hasPwChangeMarker(req));
  const providers=Array.isArray(data.user.app_metadata?.providers)?data.user.app_metadata.providers as string[]:[];
  if(state.mustChange&&!providers.includes('email'))state.mustChange=false;
  if(await mfaStepUpRequired(client))state.mfaRequired=true;
  const res=accountResponse({authenticated:true,role:state.role,mustChange:state.mustChange??false,...(state.email?{email:state.email}:{}),...(state.mfaRequired?{mfaRequired:true}:{})},200,attempted?[...updates,pwChangeMarkerClear]:updates);
  return value.data.remember===false?dropCookieExpiry(res):res;
 }catch{return accountResponse({error:'خدمة الحسابات غير متاحة حاليًا'},503)}
}
export async function DELETE(req:NextRequest){
 const config=accountConfiguration(req);if(!config)return accountResponse({error:'الحسابات غير متاحة حاليًا'},404);
 if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
 try{
  const {client,updates}=accountClient(req,config);
  const {error}=await client.auth.signOut({scope:'local'});
  if(error)return accountResponse({error:'تعذّر التأكد من إنهاء الجلسة'},503,[...updates,pwChangeMarkerClear]);
  return accountResponse({authenticated:false},200,[...updates,pwChangeMarkerClear]);
 }catch{return accountResponse({error:'تعذّر تسجيل الخروج'},503)}
}
