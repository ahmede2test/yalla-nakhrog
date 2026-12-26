import {NextRequest} from 'next/server';
import {z} from 'zod';
import {readJson} from '@/lib/server/drafts';
import {accountClient,accountConfiguration,accountResponse} from '@/lib/server/account-session-client';
import {liveRpcState,liveTryComplete} from '@/lib/server/live';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Live account session backed by Supabase Auth cookies. The state RPC only
// reports role/must_change; unlocking happens solely through
// yn_complete_password_change, which requires a post-change fresh session.
const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(128),captchaToken:z.string().min(1).max(2048).optional()}).strict();
type Config=NonNullable<ReturnType<typeof accountConfiguration>>;
type SessionState={authenticated:boolean;role?:string;mustChange?:boolean};
async function stateFromToken(token:string):Promise<SessionState>{
 try{
  let account=await liveRpcState(token);
  if(account.must_change&&await liveTryComplete(token)){
   account=await liveRpcState(token);
  }
  return {authenticated:true,role:account.role,mustChange:account.must_change};
 }catch{
  return {authenticated:true};
 }
}
async function stateFor(req:NextRequest,config:Config){
 const {client,updates}=accountClient(req,config);
 const {data,error}=await client.auth.getSession();
 if(error||!data.session||!data.session.user)return {updates,state:null as null|SessionState};
 const checked=await client.auth.getUser(data.session.access_token);
 if(checked.error||!checked.data.user)return {updates,state:{authenticated:false} as SessionState};
 return {updates,state:await stateFromToken(data.session.access_token)};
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
  const state=await stateFromToken(data.session.access_token);
  return accountResponse({authenticated:true,role:state.role,mustChange:state.mustChange??false},200,updates);
 }catch{return accountResponse({error:'خدمة الحسابات غير متاحة حاليًا'},503)}
}
export async function DELETE(req:NextRequest){
 const config=accountConfiguration(req);if(!config)return accountResponse({error:'الحسابات غير متاحة حاليًا'},404);
 if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
 try{
  const {client,updates}=accountClient(req,config);
  const {error}=await client.auth.signOut({scope:'local'});
  if(error)return accountResponse({error:'تعذّر التأكد من إنهاء الجلسة'},503,updates);
  return accountResponse({authenticated:false},200,updates);
 }catch{return accountResponse({error:'تعذّر تسجيل الخروج'},503)}
}
