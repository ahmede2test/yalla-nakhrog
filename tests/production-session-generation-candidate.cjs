'use strict';
// Isolated PGlite and simulated JWT claims only. There is NO real provider
// hook, signature verification, token refresh, session revocation or app caller.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`);
 for(const file of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+file,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
 await db.query('insert into auth.users values($1,$2),($3,$4)',[a,'fake-hash-1',b,'fake-hash-1']);
 await db.query('insert into yn_owner_candidate.reviewers values($1)',[b]);
 await db.query('insert into yn_owner_candidate.csv_importers values($1)',[a]);
 async function run(uid,generation,sql,params=[]){await db.exec('begin');try{await db.exec('set local role authenticated');const claims={sub:uid,aal:'aal2'};if(generation!==undefined)claims.yn_password_generation=generation;await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[uid,JSON.stringify(claims)]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 // New accounts remain locked even when test claims match the generation.
 await assert.rejects(run(a,'1',"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe')"),e=>e.code==='42501');
 // Fixture-only unlock is NOT an implementation of verified password change.
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id in ($1,$2)',[a,b]);
 await assert.rejects(run(a,undefined,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe')"),e=>e.code==='42501');
 const [{id}]=await run(a,'1',"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe') returning id");
 const [{id:submission}]=await run(a,'1','insert into yn_owner_candidate.submissions(draft_id) values($1) returning id',[id]);
 assert.equal((await run(a,undefined,'select id from yn_owner_candidate.drafts')).length,0);
 assert.equal((await run(a,'0','select id from yn_owner_candidate.drafts')).length,0);
 assert.equal((await run(b,'1','select id from yn_owner_candidate.submissions')).length,1);
 assert.equal((await run(b,undefined,'select id from yn_owner_candidate.submissions')).length,0);
 await assert.rejects(run(a,'1','update yn_owner_candidate.password_gate set password_generation=1 where user_id=$1',[a]),e=>e.code==='42501');
 // A password reset advances the generation and closes the gate atomically.
 await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-hash-2',a]);
 assert.equal((await run(a,'1','select id from yn_owner_candidate.drafts')).length,0);
 // Even after a fixture-only unlock, claims from before the reset remain stale.
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[a]);
 assert.equal((await run(a,'1','select id from yn_owner_candidate.drafts')).length,0);
 assert.equal((await run(a,'2','select id from yn_owner_candidate.drafts')).length,1);
 await assert.rejects(run(a,'1','insert into yn_owner_candidate.csv_import_batches(batch_id) values($1)',['10000000-0000-4000-8000-000000000001']),e=>e.code==='42501');
 // Reviewer tokens are bound independently of the submission owner's token.
 await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-hash-2',b]);
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[b]);
 assert.equal((await run(b,'1','select id from yn_owner_candidate.submissions')).length,0);
 assert.equal((await run(b,'1',"update yn_owner_candidate.submissions set status='approved' where id=$1 returning id",[submission])).length,0);
 assert.equal((await run(b,'2','select id from yn_owner_candidate.submissions')).length,1);
 assert.equal((await run(b,'2',"update yn_owner_candidate.submissions set status='approved' where id=$1 returning id",[submission])).length,1);
 console.log('Local candidate session generation: simulated missing/stale claims fail closed after fixture password reset; no real JWT or trusted unlock implemented.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
