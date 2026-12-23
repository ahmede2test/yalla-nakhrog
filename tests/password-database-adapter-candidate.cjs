'use strict';
// In-memory PGlite and fake verified sessions only. No real Supabase login,
// DB role, TLS connection, concurrent transactions or production access.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
const {makePasswordDatabaseAdapter}=require('../experiments/production-candidate/password-database-adapter.cjs');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql','010_bound_auth_sessions.sql','011_atomic_password_finalize.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$3),($2,$3)',[a,b,'fake-initial']);
 await db.query('update auth.users set encrypted_password=$1',['fake-changed']);
 const trusted=new WeakSet(),provider={isAuthenticatedSession:session=>trusted.has(session)};
 function session(userId,sessionId){const x=Object.freeze({userId,sessionId});trusted.add(x);return x}
 const a1=session(a,'10000000-0000-4000-8000-000000000001'),b1=session(b,'10000000-0000-4000-8000-000000000002'),b2=session(b,'10000000-0000-4000-8000-000000000003');
 let failFinalize=false,calls=0;
 async function query(sql,params){calls++;if(sql.includes('clock_timestamp()::text'))await new Promise(resolve=>setTimeout(resolve,5));if(failFinalize&&sql.includes('candidate_finalize_password_change'))throw Error('private-db-fixture');return db.query(sql,params)}
 const adapter=makePasswordDatabaseAdapter({query,provider});
 assert.deepEqual(await adapter.readGate(a),{mustChange:true,generation:2});assert.equal(await adapter.readGate('bad'),null);
 const cap=await adapter.databaseTime();assert.deepEqual(cap,{});
 const before=calls;
 assert.equal(await adapter.finalize({userId:a,session:{...a1},expectedGeneration:2,loginStartedAt:cap}),false);
 assert.equal(await adapter.finalize({userId:a,session:a1,expectedGeneration:2,loginStartedAt:{}}),false);
 assert.equal(await adapter.finalize({userId:b,session:a1,expectedGeneration:2,loginStartedAt:cap}),false);assert.equal(calls,before);
 assert.equal(await adapter.finalize({userId:a,session:a1,expectedGeneration:2,loginStartedAt:cap}),true);
 assert.equal(await adapter.finalize({userId:a,session:a1,expectedGeneration:2,loginStartedAt:cap}),false);
 assert.equal((await adapter.readGate(a)).mustChange,false);
 // Failed compare must not commit a binding; start capability is single-use.
 const cap2=await adapter.databaseTime();assert.equal(await adapter.finalize({userId:b,session:b1,expectedGeneration:999,loginStartedAt:cap2}),false);
 assert.equal((await db.query('select session_id from yn_owner_candidate.session_bindings where session_id=$1',[b1.sessionId])).rows.length,0);
 assert.equal(await adapter.finalize({userId:b,session:b1,expectedGeneration:2,loginStartedAt:cap2}),false);
 // A timeout may have occurred after commit. Do not reuse the capability.
 const cap3=await adapter.databaseTime();failFinalize=true;await assert.rejects(adapter.finalize({userId:b,session:b2,expectedGeneration:2,loginStartedAt:cap3}));failFinalize=false;
 assert.equal(await adapter.finalize({userId:b,session:b2,expectedGeneration:2,loginStartedAt:cap3}),false);assert.equal((await adapter.readGate(b)).mustChange,true);
 await db.query('update yn_owner_candidate.password_gate set password_generation=$1 where user_id=$2',['9223372036854775807',b]);assert.equal(await adapter.readGate(b),null);
 console.log('Local password DB adapter: fake verified sessions, opaque single-use DB time, compare rollback and ambiguous error handling passed. No real provider/DB role.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
