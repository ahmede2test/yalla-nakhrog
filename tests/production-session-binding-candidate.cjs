'use strict';
// Disposable PGlite; simulated signed claims and privileged binding fixtures.
// No real provider login, JWT signature, session revocation or parallel tests.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql','010_bound_auth_sessions.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
 const s1='10000000-0000-4000-8000-000000000001',s2='10000000-0000-4000-8000-000000000002',s3='10000000-0000-4000-8000-000000000003';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$2),($3,$4)',[a,'fake-hash-a',b,'fake-hash-b']);
 async function run(uid,session,sql,params=[]){await db.exec('begin');try{await db.exec('set local role authenticated');const claims={sub:uid,aal:'aal2'};if(session)claims.session_id=session;await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[uid,JSON.stringify(claims)]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 async function time(){return (await db.query('select clock_timestamp()::text as t')).rows[0].t}
 async function bind(uid,session,started){return (await db.query('select yn_owner_candidate.candidate_bind_session($1,$2,$3::timestamptz) as ok',[uid,session,started])).rows[0].ok}
 // Binder and session table cannot be written by authenticated clients.
 await assert.rejects(run(a,s1,'select yn_owner_candidate.candidate_bind_session($1,$2,clock_timestamp())',[a,s1]),e=>e.code==='42501');
 await assert.rejects(run(a,s1,'insert into yn_owner_candidate.session_bindings(session_id,user_id,password_generation) values($1,$2,1)',[s1,a]),e=>e.code==='42501');
 await assert.rejects(run(a,s1,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe')"),e=>e.code==='42501');
 const firstStart=await time();assert.equal(await bind(a,s1,firstStart),true);
 // A binding alone does not open the must-change gate.
 await assert.rejects(run(a,s1,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe')"),e=>e.code==='42501');
 // Fixture-only unlock: NOT proof of a real password change.
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[a]);
 const [{id}]=await run(a,s1,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe') returning id");
 assert.equal((await run(a,undefined,'select id from yn_owner_candidate.drafts')).length,0);
 assert.equal((await run(a,s2,'select id from yn_owner_candidate.drafts')).length,0);
 assert.equal((await run(b,s1,'select id from yn_owner_candidate.drafts')).length,0);
 // A login that starts before a reset cannot be bound after the reset.
 const racingStart=await time();await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-hash-a-new',a]);
 assert.equal(await bind(a,s3,racingStart),false);
 assert.equal((await run(a,s1,'select id from yn_owner_candidate.drafts')).length,0);
 // Opening gate in a fixture does not revive the old session, even if its
 // token were refreshed with the same provider session_id.
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[a]);
 assert.equal((await run(a,s1,'select id from yn_owner_candidate.drafts')).length,0);
 const secondStart=await time();assert.equal(await bind(a,s1,secondStart),false);assert.equal(await bind(a,s2,secondStart),true);
 assert.equal((await run(a,s2,'select id from yn_owner_candidate.drafts where id=$1',[id])).length,1);
 assert.equal((await run(a,s1,'select id from yn_owner_candidate.drafts')).length,0);
 assert.equal(await bind(a,s3,'2100-01-01T00:00:00Z'),false);assert.equal(await bind(a,s3,'2000-01-01T00:00:00Z'),false);
 assert.equal(await bind(b,s2,await time()),false); // global session id cannot be rebound to another user
 assert.equal((await run(b,s1,'select session_id from yn_owner_candidate.session_bindings')).length,0);
 console.log('Local session binding candidate: mocked provider session ids, pre-reset start rejection and stale-session blocking passed; no real Auth or concurrent transactions.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
