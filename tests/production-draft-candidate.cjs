'use strict';
// Isolated PGlite with simulated claims. Not real Supabase or a production approval.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;
 insert into auth.users values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb');`);
 await db.exec(fs.readFileSync('experiments/production-candidate/001_draft_foundation.sql','utf8'));
 const run=async(role,uid,sql,params=[])=>{await db.exec('begin');try{await db.exec('set local role '+role);if(uid)await db.query("select set_config('request.jwt.claim.sub',$1,true)",[uid]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}};
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
 const inserted=await run('authenticated',a,"insert into yn_owner_candidate.drafts(name,category) values('مقهى الشمس','cafe') returning id,name");const id=inserted[0].id;
 assert.equal((await run('authenticated',a,'select id,name from yn_owner_candidate.drafts')).length,1);assert.equal((await run('authenticated',b,'select id,name from yn_owner_candidate.drafts')).length,0);
 assert.equal((await run('authenticated',b,"update yn_owner_candidate.drafts set name='غير مصرح' where id=$1 returning id",[id])).length,0);
 await assert.rejects(run('authenticated',b,'insert into yn_owner_candidate.drafts(name,category,owner_id) values($1,$2,$3)',['x','cafe',a]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,'update yn_owner_candidate.drafts set owner_id=$1 where id=$2',[b,id]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,'update yn_owner_candidate.drafts set deleted_at=now() where id=$1',[id]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,'delete from yn_owner_candidate.drafts where id=$1',[id]),e=>e.code==='42501');
 await assert.rejects(run('anon',null,'select * from yn_owner_candidate.drafts'),e=>e.code==='42501');
 for(const name of ['x'.repeat(81),'name\nother'])await assert.rejects(run('authenticated',a,'insert into yn_owner_candidate.drafts(name,category) values($1,$2)',[name,'cafe']),e=>e.code==='23514');
 await assert.rejects(run('authenticated',a,'insert into yn_owner_candidate.drafts(name,category,description) values($1,$2,$3)',['مكان','cafe','x'.repeat(1001)]),e=>e.code==='23514');
 // Gate prototype is deliberately incomplete; privileged fixture transition is
 // NOT an implementation of verified password change or session revocation.
 await db.exec(fs.readFileSync('experiments/production-candidate/002_password_gate.sql','utf8'));
 await db.query('insert into yn_owner_candidate.password_gate(user_id) values($1)',[a]);
 assert.equal((await run('authenticated',a,'select id,name from yn_owner_candidate.drafts')).length,0);
 assert.equal((await run('authenticated',b,'select id,name from yn_owner_candidate.drafts')).length,0);
 await assert.rejects(run('authenticated',a,"insert into yn_owner_candidate.drafts(name,category) values('مقهى','cafe')"),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,'update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[a]),e=>e.code==='42501');
 await assert.rejects(run('authenticated',a,'insert into yn_owner_candidate.password_gate(user_id,must_change) values($1,false)',[b]),e=>e.code==='42501');
 assert.equal((await run('authenticated',b,'select user_id,must_change from yn_owner_candidate.password_gate')).length,0);
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[a]);
 assert.equal((await run('authenticated',a,'select id,name from yn_owner_candidate.drafts')).length,1);
 assert.equal((await run('authenticated',b,'select id,name from yn_owner_candidate.drafts')).length,0);
 console.log('Local draft/password gate fixture: simulated owner isolation, missing/required gate fail closed and gate self-modification denied; trusted transition NOT implemented.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
