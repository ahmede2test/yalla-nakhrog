import 'server-only';
import {createServerClient, type CookieOptions} from '@supabase/ssr';
import {NextRequest,NextResponse} from 'next/server';
import {providerFetch} from './provider-fetch';
import {uniqueAccountCookies} from './account-cookie-header.cjs';

const cookiePrefix='__Host-yn-account';
export type CookieUpdate={name:string;value:string;options:CookieOptions};
export function accountConfiguration(){
 try{
  const raw=process.env.SUPABASE_URL||'',u=new URL(raw),originRaw=process.env.ACCOUNT_ORIGIN||'',origin=new URL(originRaw),key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(raw!==u.origin||u.protocol!=='https:'||!/^\w[\w-]*\.supabase\.co$/.test(u.hostname)||originRaw!==origin.origin||origin.protocol!=='https:'||!key)return null;
  return {url:u.origin,key,origin:origin.origin};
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
  if(name===cookiePrefix||/^__Host-yn-account\.(0|[1-9][0-9]*)$/.test(name)){
   response.cookies.set(name,'',{path:'/',secure:true,httpOnly:true,sameSite:'lax',maxAge:0});
  }
 }
 return response;
}
export function accountClient(req:NextRequest,config:NonNullable<ReturnType<typeof accountConfiguration>>){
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
