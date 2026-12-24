import 'server-only';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {readJson} from '@/lib/server/drafts';
import {accountClient as clientFor,accountResponse as respond,accountConfiguration} from '@/lib/server/account-session-client';

export const runtime='nodejs';
export const dynamic='force-dynamic';

// WORK IN PROGRESS: deliberately impossible to enable via environment flags.
// Do not remove this stop until provider-enforced CAPTCHA, durable abuse limits,
// account gate/must_change, role authorization, revocation, cookie behavior,
// and the real Supabase/Vercel flow have been reviewed and tested. This is not
// connected to the current Account page or owner/reviewer routes.
const ACCOUNT_SESSION_ROUTE_READY=false;
const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(128),captchaToken:z.string().min(1).max(2048)}).strict();
function configuration(){return ACCOUNT_SESSION_ROUTE_READY?accountConfiguration():null}
function unavailable(){return respond({error:'الحسابات غير متاحة حاليًا'},404)}
function originAllowed(req:NextRequest,origin:string){return req.headers.get('origin')===origin}
export async function GET(req:NextRequest){
 const config=configuration();if(!config)return unavailable();
 try{const {client,updates}=clientFor(req,config);const {data,error}=await client.auth.getUser();
  if(error||!data.user)return respond({authenticated:false},200,updates);
  // Only authentication is represented here. Never return a role, authorize a
  // workflow or infer that the user's password gate has been satisfied.
  return respond({authenticated:true},200,updates);
 }catch{return respond({error:'تعذّر التحقق من الجلسة'},503)}
}
export async function POST(req:NextRequest){
 const config=configuration();if(!config)return unavailable();if(!originAllowed(req,config.origin))return respond({error:'الطلب غير مسموح'},403);
 try{const value=credentials.safeParse(await readJson(req));if(!value.success)return respond({error:'بيانات الدخول غير صالحة'},400);
  const {client,updates}=clientFor(req,config);const {data,error}=await client.auth.signInWithPassword({email:value.data.email,password:value.data.password,options:{captchaToken:value.data.captchaToken}});
  if(error||!data.user||!data.session)return respond({error:'تعذّر تسجيل الدخول'},401,updates);
  return respond({authenticated:true},200,updates);
 }catch{return respond({error:'خدمة الحسابات غير متاحة حاليًا'},503)}
}
export async function DELETE(req:NextRequest){
 const config=configuration();if(!config)return unavailable();if(!originAllowed(req,config.origin))return respond({error:'الطلب غير مسموح'},403);
 try{const {client,updates}=clientFor(req,config);const {error}=await client.auth.signOut({scope:'local'});
  if(error)return respond({error:'تعذّر التأكد من إنهاء الجلسة'},503,updates);
  return respond({authenticated:false},200,updates);
 }catch{return respond({error:'تعذّر تسجيل الخروج'},503)}
}
