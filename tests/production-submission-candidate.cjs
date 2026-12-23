'use strict';
// Isolated PostgreSQL-compatible simulation; not an actual Supabase security review.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;
 insert into auth.users values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),('cccccccc-cccc-4ccc-cccc-cccccccccccc');`);
 for(const file of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+file,'utf8'));
 const run=async(role,uid,sql,params=[])=>{await db.exec('begin');try{await db.exec('set local role '+role);if(uid)await db.query("select set_config('request.jwt.claim.sub',$1,true)",[uid]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}};
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-cccc-cccccccccccc';
 // Privileged fixture rows simulate gate status ONLY, not a password change.
 await db.query('insert into yn_owner_candidate.password_gate(user_id,must_change) values($1,false),($2,false),($3,true)',[a,b,c]);
 const [{id}]=await run('authenticated',a,"insert into yn_owner_candidate.drafts(name,category,address) values('مكان أول','cafe','عنوان') returning id");
 await assert.rejects(run('authenticated',b,'insert into yn_owner_candidate.submissions(draft_id) values($1)',[id]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',c,'insert into yn_owner_candidate.submissions(draft_id) values($1)',[id]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,"insert into yn_owner_candidate.submissions(draft_id,name) values($1,'forged')",[id]),e=>e.code==='42501');
 const [submission]=await run('authenticated',a,'insert into yn_owner_candidate.submissions(draft_id) values($1) returning id,name,status,address',[id]);
 assert.equal(submission.name,'مكان أول');assert.equal(submission.address,'عنوان');assert.equal(submission.status,'pending');
 assert.equal((await run('authenticated',b,'select id from yn_owner_candidate.submissions')).length,0);
 await assert.rejects(run('authenticated',a,'update yn_owner_candidate.submissions set status=$1 where id=$2',['approved',submission.id]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,'delete from yn_owner_candidate.submissions where id=$1',[submission.id]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,'insert into yn_owner_candidate.submissions(draft_id) values($1)',[id]),e=>e.code==='23505');
 await run('authenticated',a,"update yn_owner_candidate.drafts set name='اسم جديد' where id=$1",[id]);
 assert.equal((await run('authenticated',a,'select name from yn_owner_candidate.submissions where id=$1',[submission.id]))[0].name,'مكان أول');
 await db.query('update yn_owner_candidate.password_gate set must_change=true where user_id=$1',[a]);
 assert.equal((await run('authenticated',a,'select id from yn_owner_candidate.submissions')).length,0);
 await assert.rejects(run('authenticated',a,'insert into yn_owner_candidate.submissions(draft_id) values($1)',[id]),e=>e.code==='42501');
 await assert.rejects(run('anon',null,'select id from yn_owner_candidate.submissions'),e=>e.code==='42501');
 console.log('Local candidate submission: owner snapshot immutable, cross-owner and gate denied; decisions/publication not implemented. Simulated claims only.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
