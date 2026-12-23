'use strict';
// Real client library against fake HTTP Auth and disposable PGlite. The fake
// provider checks passwords and returns fixture JWTs; no real Supabase/JWT/MFA.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
const {makeSupabasePasswordAdapter}=require('../experiments/production-candidate/supabase-password-adapter.cjs');
const {makeObservedDatabaseAdapter,changeObservedPassword}=require('../experiments/production-observed-core/password-orchestration.cjs');
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
(async()=>{const db=new PGlite();try{
 for(const f of ['auth-fixture.sql','password-finalize-experiment.sql'])await db.exec(fs.readFileSync('experiments/production-observed-core/'+f,'utf8'));
 const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',racer='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',origin='https://fixture.supabase.test',temp='fixture-temporary-password',next='fixture-new-password-123';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$3),($2,$3)',[owner,racer,'fixture-initial']);
 const users=new Map([[owner,{email:'owner@example.test',password:temp}],[racer,{email:'racer@example.test',password:temp}]]),tokens=new Map();let seq=0,race=false,lastSession=null;
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','x-supabase-api-version':'2024-01-01'}});
 const profile=uid=>({id:uid,aud:'authenticated',role:'authenticated',email:users.get(uid).email,app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});
 async function fakeFetch(input,init={}){
  const url=new URL(typeof input==='string'?input:input.url),method=(init.method||'GET').toUpperCase(),body=init.body?JSON.parse(String(init.body)):null;
  if(url.pathname==='/auth/v1/token'&&method==='POST'){
   const found=[...users].find(([,u])=>u.email===body.email&&u.password===body.password);if(!found)return reply({code:'invalid_credentials',msg:'fixture'},400);
   const uid=found[0],sid='20000000-0000-4000-8000-'+String(++seq).padStart(12,'0');
   await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,uid]);
   const token=`${encode({alg:'HS256',typ:'JWT'})}.${encode({iss:origin+'/auth/v1',sub:uid,aud:'authenticated',session_id:sid,exp:Math.floor(Date.now()/1000)+600})}.${Buffer.from('fake-signature').toString('base64url')}`;
   tokens.set(token,uid);return reply({access_token:token,token_type:'bearer',expires_in:600,refresh_token:'private-fixture-refresh',user:profile(uid)});
  }
  const uid=tokens.get((new Headers(init.headers).get('authorization')||'').replace(/^Bearer /i,''));if(!uid)return reply({code:'invalid_jwt'},401);
  if(url.pathname==='/auth/v1/user'&&method==='GET')return reply(profile(uid));
  if(url.pathname==='/auth/v1/user'&&method==='PUT'){
   if(body.current_password!==users.get(uid).password)return reply({code:'current_password_mismatch'},400);
   users.get(uid).password=body.password;await db.query('update auth.users set encrypted_password=$1 where id=$2',['fixture-hash-'+(++seq),uid]);return reply(profile(uid));
  }
  return reply({code:'unexpected'},404);
 }
 function deps(){let n=0;const provider=makeSupabasePasswordAdapter({url:origin,publishableKey:'fixture-key',fetchFn:fakeFetch,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>`fixture-captcha-${++n}`});
  const query=async(sql,args)=>{if(sql.includes('clock_timestamp()::text'))await new Promise(r=>setTimeout(r,4));if(race&&sql.includes('experimental_finalize_password')){users.get(args[0]).password='fixture-second-reset';await db.query('update auth.users set encrypted_password=$1 where id=$2',['fixture-race-reset',args[0]])}return db.query(sql,args)};
  const store=makeObservedDatabaseAdapter({query,provider});return {...provider,...store,finalize:async x=>{const ok=await store.finalize(x);if(ok)lastSession=x.session.sessionId;return ok}};
 }
 // A browser-created object or caller-supplied timestamp is not a trusted capability.
 const guarded=deps(),time=await guarded.databaseTime();
 assert.equal(await guarded.finalize({userId:owner,session:{userId:owner,sessionId:'20000000-0000-4000-8000-000000000001'},expectedVersion:1,loginStartedAt:time}),false);
 assert.equal(await guarded.finalize({userId:owner,session:{userId:owner,sessionId:'20000000-0000-4000-8000-000000000001'},expectedVersion:1,loginStartedAt:{}}),false);
 const principal={userId:owner,email:users.get(owner).email};
 assert.deepEqual(await changeObservedPassword({principal,currentPassword:temp,newPassword:temp},deps()),{status:400,error:'INVALID_PASSWORD'});
 const wrong=await changeObservedPassword({principal,currentPassword:'wrong',newPassword:next},deps());assert.deepEqual(wrong,{status:401,error:'CURRENT_PASSWORD_INVALID'});
 assert.deepEqual(await changeObservedPassword({principal,currentPassword:temp,newPassword:next},deps()),{status:200,result:'CHANGED_SIGN_IN_AGAIN'});
 assert.deepEqual((await db.query('select must_change,pw_version from app.accounts where user_id=$1',[owner])).rows[0],{must_change:false,pw_version:1});
 await db.query("select set_config('fixture.sub',$1,false),set_config('fixture.claims',$2,false)",[owner,JSON.stringify({sub:owner,session_id:lastSession,aal:'aal1'})]);assert.equal((await db.query("select app.gate('owner') as id")).rows[0].id,owner);
 race=true;const failed=await changeObservedPassword({principal:{userId:racer,email:users.get(racer).email},currentPassword:temp,newPassword:next},deps());race=false;
 assert.deepEqual(failed,{status:503,error:'CHANGE_UNCONFIRMED'});assert.equal((await db.query('select must_change from app.accounts where user_id=$1',[racer])).rows[0].must_change,true);
 assert(!JSON.stringify(failed).includes(next));
 console.log('Observed-schema integration: real supabase-js with fake provider + PGlite, version-zero first login, wrong password and simulated reset timing; not real Supabase.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
