'use strict';
// Disposable PGlite with fake Auth rows and privileged fixture-only unlocks.
// Does not exercise real Supabase Auth, JWTs, dashboard, sessions, or concurrency.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create role fake_auth nologin; create schema auth;
 create table auth.users(id uuid primary key, encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon,fake_auth; grant execute on function auth.uid() to authenticated,anon;
 grant insert,update,select on auth.users to fake_auth;
 insert into auth.users values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','fake-hash-1');`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-cccc-cccccccccccc';
 async function queryAs(role,uid,sql,params=[]){await db.exec('begin');try{await db.exec('set local role '+role);if(uid)await db.query("select set_config('request.jwt.claim.sub',$1,true)",[uid]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 // Pre-existing users are not backfilled. Missing gate must fail closed.
 assert.equal((await queryAs('authenticated',a,'select id from yn_owner_candidate.drafts')).length,0);
 await assert.rejects(queryAs('authenticated',a,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe')"),e=>e.code==='42501');
 await queryAs('fake_auth',null,'insert into auth.users(id,encrypted_password) values($1,$2)',[b,'fake-hash-1']);
 let [gate]=(await db.query('select must_change,password_generation from yn_owner_candidate.password_gate where user_id=$1',[b])).rows;
 assert.equal(gate.must_change,true);assert.equal(Number(gate.password_generation),1);
 await assert.rejects(queryAs('authenticated',b,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe')"),e=>e.code==='42501');
 // This privileged change simulates an unlock and is NOT an unlock implementation.
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[b]);
 const [{id}]=await queryAs('authenticated',b,"insert into yn_owner_candidate.drafts(name,category) values('مكان','cafe') returning id");
 await queryAs('fake_auth',null,'update auth.users set encrypted_password=$1 where id=$2',['fake-hash-1',b]);
 [gate]=(await db.query('select must_change,password_generation from yn_owner_candidate.password_gate where user_id=$1',[b])).rows;
 assert.equal(gate.must_change,false);assert.equal(Number(gate.password_generation),1);
 await queryAs('fake_auth',null,'update auth.users set encrypted_password=$1 where id=$2',['fake-hash-2',b]);
 [gate]=(await db.query('select must_change,password_generation from yn_owner_candidate.password_gate where user_id=$1',[b])).rows;
 assert.equal(gate.must_change,true);assert.equal(Number(gate.password_generation),2);
 assert.equal((await queryAs('authenticated',b,'select id from yn_owner_candidate.drafts where id=$1',[id])).length,0);
 await assert.rejects(queryAs('authenticated',b,'update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[b]),e=>e.code==='42501');
 await assert.rejects(queryAs('authenticated',b,'select password_generation from yn_owner_candidate.password_gate'),e=>e.code==='42501');
 await assert.rejects(queryAs('authenticated',b,'select yn_owner_candidate.candidate_gate_cas_unlock($1,$2)',[b,2]),e=>e.code==='42501');
 async function fixtureCas(generation){return (await db.query('select yn_owner_candidate.candidate_gate_cas_unlock($1,$2) as unlocked',[b,generation])).rows[0].unlocked}
 assert.equal(await fixtureCas(1),false);assert.equal(await fixtureCas(null),false);
 assert.equal(await fixtureCas(2),true);assert.equal(await fixtureCas(2),false);
 assert.equal((await queryAs('authenticated',b,'select id from yn_owner_candidate.drafts where id=$1',[id])).length,1);
 await queryAs('fake_auth',null,'update auth.users set encrypted_password=$1 where id=$2',['fake-hash-3',b]);
 assert.equal(await fixtureCas(2),false);
 [gate]=(await db.query('select must_change,password_generation from yn_owner_candidate.password_gate where user_id=$1',[b])).rows;
 assert.equal(gate.must_change,true);assert.equal(Number(gate.password_generation),3);
 await db.exec('begin');await db.query('insert into auth.users(id,encrypted_password) values($1,$2)',[c,'fake-hash-3']);await db.exec('rollback');
 assert.equal((await db.query('select user_id from yn_owner_candidate.password_gate where user_id=$1',[c])).rows.length,0);
 console.log('Local auth gate prototype: new account and password change fail closed; fake hashes and fixture unlock only. Real Auth, trusted verification and session revocation NOT implemented; CAS caller is a privileged fixture.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
