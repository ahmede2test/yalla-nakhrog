'use strict';
// Disposable local integration: real supabase-js adapter + fake HTTP Auth +
// PGlite candidate SQL. JWT verification and provider behavior are MOCKED.
// No real service, password, access token, project configuration or network.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
const {makeSupabasePasswordAdapter}=require('../experiments/production-candidate/supabase-password-adapter.cjs');
const {changeRequiredPassword}=require('../experiments/production-candidate/password-change-orchestration.cjs');
const {makePasswordDatabaseAdapter}=require('../experiments/production-candidate/password-database-adapter.cjs');
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql','010_bound_auth_sessions.sql','011_atomic_password_finalize.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',racer='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',origin='https://fixture.supabase.test',oldSession='10000000-0000-4000-8000-000000000001';
 const temporary='fixture-temporary-password',next='fixture-new-password-123';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$3),($2,$3)',[owner,racer,'fake-initial-value']);
 const users=new Map([[owner,{email:'owner@example.test',password:temporary}],[racer,{email:'racer@example.test',password:temporary}]]),tokens=new Map(),captchas=[];let seq=0,race=false,lastBound=null;
 async function dbTime(){await new Promise(resolve=>setTimeout(resolve,5));return (await db.query('select clock_timestamp()::text as t')).rows[0].t}
 async function bind(uid,sid,t){return (await db.query('select yn_owner_candidate.candidate_bind_session($1,$2,$3::timestamptz) as ok',[uid,sid,t])).rows[0].ok}
 async function gate(uid){const [r]=(await db.query('select must_change,password_generation from yn_owner_candidate.password_gate where user_id=$1',[uid])).rows;return {mustChange:r.must_change,generation:Number(r.password_generation)}}
 async function asUser(uid,sid,sql){await db.exec('begin');try{await db.exec('set local role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[uid,JSON.stringify({sub:uid,aal:'aal1',session_id:sid})]);const r=await db.query(sql);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 assert.equal(await bind(owner,oldSession,await dbTime()),true);await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[owner]);
 const [{id}]=await asUser(owner,oldSession,"insert into yn_owner_candidate.drafts(name,category) values('مكان تجريبي','cafe') returning id");
 await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-admin-reset',owner]);
 const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','x-supabase-api-version':'2024-01-01'}});
 const profile=uid=>({id:uid,aud:'authenticated',role:'authenticated',email:users.get(uid).email,app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});
 async function fakeFetch(input,init={}){
  const url=new URL(typeof input==='string'?input:input.url),method=(init.method||'GET').toUpperCase(),body=init.body?JSON.parse(String(init.body)):null;
  if(url.pathname==='/auth/v1/token'&&method==='POST'){
   captchas.push(body.gotrue_meta_security?.captcha_token);const found=[...users.entries()].find(([,u])=>u.email===body.email&&u.password===body.password);
   if(!found)return response({code:'invalid_credentials',msg:'fixture'},400);
   const uid=found[0],sid='20000000-0000-4000-8000-'+String(++seq).padStart(12,'0');
   const token=`${encode({alg:'HS256',typ:'JWT'})}.${encode({iss:origin+'/auth/v1',sub:uid,aud:'authenticated',session_id:sid,exp:Math.floor(Date.now()/1000)+600})}.${Buffer.from('fake-signature').toString('base64url')}`;
   tokens.set(token,uid);return response({access_token:token,token_type:'bearer',expires_in:600,refresh_token:'private-fixture-refresh',user:profile(uid)});
  }
  const authorization=new Headers(init.headers).get('authorization')||'',uid=tokens.get(authorization.replace(/^Bearer /i,''));if(!uid)return response({code:'invalid_jwt'},401);
  if(url.pathname==='/auth/v1/user'&&method==='GET')return response(profile(uid));
  if(url.pathname==='/auth/v1/user'&&method==='PUT'){
   const user=users.get(uid);if(body.current_password!==user.password)return response({code:'current_password_mismatch'},400);
   user.password=body.password;await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-updated-'+(++seq),uid]);return response(profile(uid));
  }
  return response({code:'unexpected'},404);
 }
 function adapters(){let n=0;return makeSupabasePasswordAdapter({url:origin,publishableKey:'fixture-public-key',fetchFn:fakeFetch,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>`fixture-captcha-${++n}`})}
 function dependencies(){
  const provider=adapters();
  const query=async(sql,params)=>{
   if(sql.includes('clock_timestamp()::text'))await new Promise(resolve=>setTimeout(resolve,5));
   if(race&&sql.includes('candidate_finalize_password_change')){const uid=params[0];users.get(uid).password='fixture-second-reset';await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-race-reset',uid])}
   return db.query(sql,params);
  };
  const database=makePasswordDatabaseAdapter({query,provider});
  return {...provider,...database,finalize:async args=>{const ok=await database.finalize(args);if(ok)lastBound=args.session.sessionId;return ok}};
 }
 const deps=dependencies(),principal={userId:owner,email:users.get(owner).email};
 const outcome=await changeRequiredPassword({principal,currentPassword:temporary,newPassword:next},deps);
 assert.deepEqual(outcome,{status:200,result:'CHANGED_SIGN_IN_AGAIN'});assert.deepEqual(captchas,['fixture-captcha-1','fixture-captcha-2']);
 assert.equal((await gate(owner)).mustChange,false);assert.equal((await asUser(owner,oldSession,'select id from yn_owner_candidate.drafts')).length,0);
 assert.equal((await asUser(owner,lastBound,`select id from yn_owner_candidate.drafts where id='${id}'`)).length,1);
 assert(!JSON.stringify(outcome).includes(next));assert(!JSON.stringify(outcome).includes('private-fixture-refresh'));
 race=true;const failed=await changeRequiredPassword({principal:{userId:racer,email:users.get(racer).email},currentPassword:temporary,newPassword:next},dependencies());race=false;
 assert.deepEqual(failed,{status:503,error:'CHANGE_UNCONFIRMED'});assert.equal((await gate(racer)).mustChange,true);
 assert.equal((await db.query('select session_id from yn_owner_candidate.session_bindings where user_id=$1',[racer])).rows.length,0);
 console.log('Local password integration: real supabase-js against fake Auth + PGlite; current password, old-session denial and reset race tested. No live service or real JWT verification.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
