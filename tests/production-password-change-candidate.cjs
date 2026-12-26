'use strict';
// Local integration: test-only provider + disposable PGlite. No actual
// Supabase Auth, real passwords, HTTP, MFA, production roles or JWTs.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
const {changeRequiredPassword}=require('../experiments/production-candidate/password-change-orchestration.cjs');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql','010_bound_auth_sessions.sql','011_atomic_password_finalize.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-accc-cccccccccccc',d='dddddddd-dddd-4ddd-addd-dddddddddddd',e='eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee';
 const oldSession='10000000-0000-4000-8000-000000000001',temporary='fixture-temporary-password',newPassword='fixture-new-password-123';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$6),($2,$6),($3,$6),($4,$6),($5,$6)',[a,b,c,d,e,'fake-initial-value']);
 const users=new Map([[a,{email:'a@example.test',password:temporary}],[b,{email:'b@example.test',password:temporary}],[c,{email:'c@example.test',password:temporary}],[d,{email:'d@example.test',password:temporary}],[e,{email:'e@example.test',password:temporary}]]);
 // PGlite may expose millisecond clock precision; cross that boundary to
 // model a post-reset login start. Equal timestamps correctly fail closed.
 async function dbTime(){await new Promise(resolve=>setTimeout(resolve,5));return (await db.query('select clock_timestamp()::text as t')).rows[0].t}
 async function bind(uid,sid,t){return (await db.query('select yn_owner_candidate.candidate_bind_session($1,$2,$3::timestamptz) as ok',[uid,sid,t])).rows[0].ok}
 async function readGate(uid){const [r]=(await db.query('select must_change,password_generation from yn_owner_candidate.password_gate where user_id=$1',[uid])).rows;return r?{mustChange:r.must_change,generation:Number(r.password_generation)}:null}
 async function asUser(uid,sid,sql,params=[]){await db.exec('begin');try{await db.exec('set local role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[uid,JSON.stringify({sub:uid,aal:'aal1',session_id:sid})]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 // Set up a prior authenticated session and a private draft; fixture unlock is
 // only for arranging the test, never the implementation of password change.
 assert.equal(await bind(a,oldSession,await dbTime()),true);await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[a]);
 const [{id:draft}]=await asUser(a,oldSession,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe') returning id");
 // Simulate admin resetting the password to a distinct temporary value.
 await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-reset-value',a]);
 assert.equal((await asUser(a,oldSession,'select id from yn_owner_candidate.drafts')).length,0);
 let sequence=10,finalizeCalls=0,providerCalls=0,lastVerifiedSession=null,race=false,failAfterUpdate=false,wrongNewIdentity=false,resetBeforeUpdate=false;
 const deps={
  readGate,
  async authenticate(email,password){providerCalls++;const found=[...users.entries()].find(([,u])=>u.email===email&&u.password===password);if(!found)return null;
   const sid='20000000-0000-4000-8000-'+String(++sequence).padStart(12,'0');
   const userId=wrongNewIdentity&&password===newPassword?b:found[0];
   const session={userId,sessionId:sid,token:'private-provider-fixture'};lastVerifiedSession=session;return session},
  async updatePassword(session,currentPassword,password){const user=users.get(session.userId);if(!user)return false;
   if(resetBeforeUpdate){user.password='fixture-admin-reset';await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-provider-reset',session.userId])}
   if(user.password!==currentPassword)return false;user.password=password;
   await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-update-'+(++sequence),session.userId]);
   if(failAfterUpdate)throw Error('provider timeout private fixture');return true},
  databaseTime:async()=>({fixtureTime:await dbTime()}),
  async finalize({userId,session,expectedGeneration,loginStartedAt}){finalizeCalls++;if(session.userId!==userId)return false;
   if(race)await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-race-'+(++sequence),userId]);
   return (await db.query('select yn_owner_candidate.candidate_finalize_password_change($1,$2,$3::timestamptz,$4) as ok',[userId,session.sessionId,loginStartedAt.fixtureTime,expectedGeneration])).rows[0].ok}
 };
 const principal=uid=>({userId:uid,email:users.get(uid).email});
 assert.equal((await changeRequiredPassword({principal:principal(a),currentPassword:temporary,newPassword:temporary},deps)).error,'INVALID_PASSWORD');assert.equal(providerCalls,0);
 assert.equal((await changeRequiredPassword({principal:principal(a),currentPassword:'incorrect',newPassword},deps)).error,'CURRENT_PASSWORD_INVALID');
 assert.equal((await readGate(a)).mustChange,true);assert.equal(finalizeCalls,0);
 const ok=await changeRequiredPassword({principal:principal(a),currentPassword:temporary,newPassword},deps);
 assert.deepEqual(ok,{status:200,result:'CHANGED_SIGN_IN_AGAIN'});assert.equal((await readGate(a)).mustChange,false);assert.equal((await readGate(a)).generation,3);
 assert.equal((await asUser(a,oldSession,'select id from yn_owner_candidate.drafts where id=$1',[draft])).length,0);
 assert.equal((await asUser(a,lastVerifiedSession.sessionId,'select id from yn_owner_candidate.drafts where id=$1',[draft])).length,1);
 assert(!JSON.stringify(ok).includes('private-provider-fixture'));assert(!JSON.stringify(ok).includes(newPassword));
 // Concurrent reset before finalize: no binding is committed and gate stays closed.
 race=true;const raced=await changeRequiredPassword({principal:principal(b),currentPassword:temporary,newPassword},deps);race=false;
 assert.deepEqual(raced,{status:503,error:'CHANGE_UNCONFIRMED'});assert.equal((await readGate(b)).mustChange,true);
 assert.equal((await db.query('select session_id from yn_owner_candidate.session_bindings where user_id=$1',[b])).rows.length,0);
 // A provider timeout after accepting the update is ambiguous; fail closed.
 failAfterUpdate=true;const timeout=await changeRequiredPassword({principal:principal(c),currentPassword:temporary,newPassword},deps);failAfterUpdate=false;
 assert.deepEqual(timeout,{status:503,error:'CHANGE_UNCONFIRMED'});assert.equal((await readGate(c)).mustChange,true);
 // Failed compare rolls back its new session binding even inside a successful SQL call.
 const rollbackSession='30000000-0000-4000-8000-000000000001',started=await dbTime();
 assert.equal((await db.query('select yn_owner_candidate.candidate_finalize_password_change($1,$2,$3::timestamptz,$4) as ok',[c,rollbackSession,started,999])).rows[0].ok,false);
 assert.equal((await db.query('select session_id from yn_owner_candidate.session_bindings where session_id=$1',[rollbackSession])).rows.length,0);
 await assert.rejects(asUser(c,rollbackSession,'select yn_owner_candidate.candidate_finalize_password_change($1,$2,$3::timestamptz,$4)',[c,rollbackSession,started,2]),e=>e.code==='42501');
 // New-password authentication returning a different identity must not unlock.
 wrongNewIdentity=true;const mismatch=await changeRequiredPassword({principal:principal(d),currentPassword:temporary,newPassword},deps);wrongNewIdentity=false;
 assert.deepEqual(mismatch,{status:503,error:'CHANGE_UNCONFIRMED'});assert.equal((await readGate(d)).mustChange,true);
 // Test-only provider requires the current password again at update; a reset
 // between sign-in and update fails closed. Real provider race behavior unverified.
 resetBeforeUpdate=true;const reset=await changeRequiredPassword({principal:principal(e),currentPassword:temporary,newPassword},deps);resetBeforeUpdate=false;
 assert.deepEqual(reset,{status:503,error:'CHANGE_UNCONFIRMED'});assert.equal((await readGate(e)).mustChange,true);assert.equal(users.get(e).password,'fixture-admin-reset');
 console.log('Local password transition: fake Auth + candidate SQL, wrong password, stale session, reset race and timeout passed; no real provider or production adapter.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
