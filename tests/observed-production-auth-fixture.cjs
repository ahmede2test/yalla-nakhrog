'use strict';
// In-memory, manually reconstructed fixture from read-only production metadata.
// Claims, session creation and the opening of must_change are simulations;
// no real Supabase, JWT verification, network, MFA, actual password or race.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(fs.readFileSync('experiments/production-observed-core/auth-fixture.sql','utf8'));
 const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',admin='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
 const old='10000000-0000-4000-8000-000000000001',fresh='10000000-0000-4000-8000-000000000002',adminSession='20000000-0000-4000-8000-000000000001';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$3),($2,$3)',[owner,admin,'fixture-initial']);
 assert.deepEqual((await db.query('select role,must_change,pw_version from app.accounts where user_id=$1',[owner])).rows[0],{role:'owner',must_change:true,pw_version:0});
 await db.query("update app.accounts set role='admin' where user_id=$1",[admin]);
 await db.query("insert into auth.sessions(id,user_id,created_at) values($1,$3,clock_timestamp()+interval '1 second'),($2,$4,clock_timestamp()+interval '1 second')",[old,adminSession,owner,admin]);
 async function gate(uid,sid,role,aal='aal1'){await db.query("select set_config('fixture.sub',$1,false),set_config('fixture.claims',$2,false)",[uid,JSON.stringify({sub:uid,session_id:sid,aal})]);return db.query('select app.gate($1) as user_id',[role])}
 await assert.rejects(gate(owner,old,'owner'),e=>e.code==='42501'); // still locked
 // Opening the gate is a privileged fixture operation, NOT an implementation.
 await db.query('update app.accounts set must_change=false where user_id in ($1,$2)',[owner,admin]);
 assert.equal((await gate(owner,old,'owner')).rows[0].user_id,owner);
 await assert.rejects(gate(owner,adminSession,'owner'),e=>e.code==='42501');
 await assert.rejects(gate(admin,adminSession,'admin','aal1'),e=>e.code==='42501');
 assert.equal((await gate(admin,adminSession,'admin','aal2')).rows[0].user_id,admin);
 // Equal password hash must not revoke a fixture session.
 await db.query('update auth.users set encrypted_password=$2 where id=$1',[owner,'fixture-initial']);assert.equal(Number((await db.query('select count(*) as n from auth.sessions where user_id=$1',[owner])).rows[0].n),1);
 // A changed hash locks and increments gate and removes ALL fixture sessions.
 await db.query('update auth.users set encrypted_password=$2 where id=$1',[owner,'fixture-next']);
 assert.deepEqual((await db.query('select must_change,pw_version from app.accounts where user_id=$1',[owner])).rows[0],{must_change:true,pw_version:1});
 assert.equal(Number((await db.query('select count(*) as n from auth.sessions where user_id=$1',[owner])).rows[0].n),0);await assert.rejects(gate(owner,old,'owner'),e=>e.code==='42501');
 // Simulate a fresh session then re-open as privileged fixture; no actual
 // provider has verified it and this does not prove safe unlock behavior.
 await db.query("insert into auth.sessions(id,user_id,created_at) values($1,$2,clock_timestamp()+interval '1 second')",[fresh,owner]);await assert.rejects(gate(owner,fresh,'owner'),e=>e.code==='42501');
 await db.query('update app.accounts set must_change=false where user_id=$1',[owner]);assert.equal((await gate(owner,fresh,'owner')).rows[0].user_id,owner);
 await db.query('update auth.users set encrypted_password=$2 where id=$1',[owner,'fixture-reset']);assert.equal(Number((await db.query('select count(*) as n from auth.sessions where user_id=$1',[owner])).rows[0].n),0);
 await db.query('update app.accounts set must_change=false where user_id=$1',[owner]);await assert.rejects(gate(owner,fresh,'owner'),e=>e.code==='42501');
 console.log('Observed-core local reconstruction: gate/session semantics and fixture reset passed; no real Supabase Auth, JWT, MFA, races, or trusted unlock.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
