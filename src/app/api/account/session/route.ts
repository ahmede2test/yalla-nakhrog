import 'server-only';
import {createServerClient, type CookieOptions} from '@supabase/ssr';
import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {providerFetch} from '@/lib/server/provider-fetch';
import {readJson} from '@/lib/server/drafts';
import {uniqueAccountCookies} from '@/lib/server/account-cookie-header.cjs';

export const runtime='nodejs';
export const dynamic='force-dynamic';

// WORK IN PROGRESS: deliberately impossible to enable via environment flags.
// Do not remove this stop until provider-enforced CAPTCHA, durable abuse limits,
// account gate/must_change, role authorization, revocation, cookie behavior,
// and the real Supabase/Vercel flow have been reviewed and tested. This is not
// connected to the current Account page or owner/reviewer routes.
const ACCOUNT_SESSION_ROUTE_READY=false;
const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(128),captchaToken:z.string().min(1).max(2048)}).strict();
const cookiePrefix='__Host-yn-account';
type CookieUpdate={name:string;value:string;options:CookieOptions};
function configuration(){
 if(!ACCOUNT_SESSION_ROUTE_READY)return null;
 try{
  const raw=process.env.SUPABASE_URL||'',u=new URL(raw),originRaw=process.env.ACCOUNT_ORIGIN||'',origin=new URL(originRaw),key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(raw!==u.origin||u.protocol!=='https:'||!/^\w[\w-]*\.supabase\.co$/.test(u.hostname)||originRaw!==origin.origin||origin.protocol!=='https:'||!key)return null;
  return {url:u.origin,key,origin:origin.origin};
 }catch{return null}
}
function respond(data:unknown,status:number,updates:CookieUpdate[]=[]){
 const response=NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 for(const {name,value,options} of updates){
  // __Host- cookies must be host-only, secure and rooted at /. Never allow the
  // provider library to weaken these properties via default options.
  response.cookies.set(name,value,{...options,domain:undefined,path:'/',secure:true,httpOnly:true,sameSite:'lax'});
 }
 return response;
}
function clientFor(req:NextRequest,config:NonNullable<ReturnType<typeof configuration>>){
 // NextRequest.cookies is name-keyed and can already have collapsed duplicate
 // cookies; inspect the original header before accessing that parsed map.
 if(!uniqueAccountCookies(req.headers.get('cookie'),cookiePrefix))throw Error('ambiguous cookies');
 const all=req.cookies.getAll().filter(c=>c.name===cookiePrefix||c.name.startsWith(cookiePrefix+'.'));
 const jar=new Map(all.map(c=>[c.name,c.value])),updates:CookieUpdate[]=[];
 const client=createServerClient(config.url,config.key,{
  cookieOptions:{name:cookiePrefix,path:'/',secure:true,httpOnly:true,sameSite:'lax'},
  cookies:{
   getAll:()=>Array.from(jar,([name,value])=>({name,value})),
   setAll:(items)=>{for(const item of items){if(item.name!==cookiePrefix&&!item.name.startsWith(cookiePrefix+'.'))throw Error('unexpected auth cookie');jar.set(item.name,item.value);updates.push(item)}}
  },
  global:{fetch:providerFetch}
 });
 return {client,updates};
}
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
