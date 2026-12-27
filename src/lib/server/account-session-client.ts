import 'server-only';
import {createServerClient, type CookieOptions} from '@supabase/ssr';
import {NextRequest,NextResponse} from 'next/server';
import {providerFetch} from './provider-fetch';
import {uniqueAccountCookies} from './account-cookie-header.cjs';

const cookiePrefix='__Host-yn-account';
export type CookieUpdate={name:string;value:string;options:CookieOptions};
// Short-lived marker set ONLY by a successful password change through this
// site (POST /api/account/password). The next login is allowed to complete
// the must_change unlock only while this marker is present, so a plain
// login with a temporary password can never unlock the account by itself
// (e.g. when the temporary password was set directly in the database,
// which also moves pw_changed_at). Cleared on the first login attempt
// that consumes it, on logout, and after 10 minutes.
export const pwChangeMarkerCookie='__Host-yn-pw-changed';
export const pwChangeMarkerSet:CookieUpdate={name:pwChangeMarkerCookie,value:'1',options:{maxAge:600}};
export const pwChangeMarkerClear:CookieUpdate={name:pwChangeMarkerCookie,value:'',options:{maxAge:0}};
export function hasPwChangeMarker(req:NextRequest){
 return req.cookies.get(pwChangeMarkerCookie)?.value==='1';
}
export function isAllowedAppOrigin(originRaw:string){
 try{
  const o=new URL(originRaw);
  if(originRaw!==o.origin)return false;
  if(o.protocol==='https:'&&(o.hostname==='yalla-nakhrog.vercel.app'||/^yalla-nakhrog(-[a-z0-9]+){1,2}\.vercel\.app$/.test(o.hostname)))return true;
  // Local development only; production deployments always use HTTPS above.
  if((o.hostname==='localhost'||o.hostname==='127.0.0.1')&&(o.protocol==='http:'||o.protocol==='https:'))return true;
  return false;
 }catch{return false}
}
export function accountConfiguration(req?:Request){
 try{
  const raw=process.env.SUPABASE_URL||'',u=new URL(raw),key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(raw!==u.origin||u.protocol!=='https:'||!/^\w[\w-]*\.supabase\.co$/.test(u.hostname)||!key)return null;
  const reqOrigin=req?.headers.get('origin')||'';
  const envRaw=process.env.ACCOUNT_ORIGIN||'';
  let envOrigin='';
  if(envRaw){const eo=new URL(envRaw);if(envRaw===eo.origin&&eo.protocol==='https:')envOrigin=eo.origin}
  const origin=isAllowedAppOrigin(reqOrigin)?reqOrigin:envOrigin;
  if(!origin)return null;
  return {url:u.origin,key,origin};
 }catch{return null}
}
export function accountResponse(data:unknown,status:number,updates:CookieUpdate[]=[]){
 const response=NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 for(const {name,value,options} of updates)response.cookies.set(name,value,{...options,domain:undefined,path:'/',secure:true,httpOnly:true,sameSite:'lax'});
 return response;
}
// Clears only this application's auth cookies. This is local browser cleanup;
// it is not proof that Supabase revoked the corresponding server session.
export function accountResponseClearingSession(req:NextRequest,data:unknown,status:number,updates:CookieUpdate[]=[]){
 const response=accountResponse(data,status,updates);
 const names=new Set([...req.cookies.getAll().map(c=>c.name),...updates.map(c=>c.name)]);
 for(const name of names){
  if(name===cookiePrefix||/^__Host-yn-account(\.(0|[1-9][0-9]*)|(-code-verifier|-flows-code-verifier|-flow-[a-z0-9_-]{8,64}-code-verifier)(\.(0|[1-9][0-9]*))?)$/i.test(name)){
   response.cookies.set(name,'',{path:'/',secure:true,httpOnly:true,sameSite:'lax',maxAge:0});
  }
 }
 return response;
}
export function accountClient(req:NextRequest,config:NonNullable<ReturnType<typeof accountConfiguration>>){
 if(!uniqueAccountCookies(req.headers.get('cookie'),cookiePrefix))throw Error('ambiguous cookies');
 // @supabase/ssr writes PKCE flow cookies ('<prefix>-flow-<hash>-code-verifier')
 // during signUp; they must pass through getAll/setAll or signUp throws before
 // the request ever reaches the provider.
 const isAccountCookie=(name:string)=>name===cookiePrefix||name.startsWith(cookiePrefix+'.')||(name.startsWith(cookiePrefix+'-')&&name.includes('-code-verifier'));
 const all=req.cookies.getAll().filter(c=>isAccountCookie(c.name));
 const jar=new Map(all.map(c=>[c.name,c.value])),updates:CookieUpdate[]=[];
 const client=createServerClient(config.url,config.key,{
  cookieOptions:{name:cookiePrefix,path:'/',secure:true,httpOnly:true,sameSite:'lax',maxAge:34560000},
  cookies:{
   getAll:()=>Array.from(jar,([name,value])=>({name,value})),
   setAll:(items)=>{for(const item of items){if(!isAccountCookie(item.name))throw Error('unexpected auth cookie');jar.set(item.name,item.value);updates.push(item)}}
  },
  global:{fetch:providerFetch}
 });
 return {client,updates};
}
// Returns the stored session, explicitly refreshing it when the access
// token has expired. getSession already refreshes internally; the extra
// refreshSession retry rescues transient provider failures and refresh
// rotation races (parallel session fetches from header + page) that
// would otherwise look like a logout. Successful refreshes write the
// rotated cookies through the client's setAll into `updates`.
export async function freshSession(client:ReturnType<typeof accountClient>['client']){
 try{
  const current=await client.auth.getSession();
  if(current.data?.session)return current.data.session;
 }catch{}
 try{
  const refreshed=await client.auth.refreshSession();
  if(refreshed.data?.session)return refreshed.data.session;
 }catch{}
 return null;
}
