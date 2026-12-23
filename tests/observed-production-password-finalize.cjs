'use strict';
// Simulated provider/sessions only. Do not use as evidence of safe production Auth.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 for(const f of ['auth-fixture.sql','password-finalize-experiment.sql'])await db.exec(fs.readFileSync('experiments/production-observed-core/'+f,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
 const s='10000000-0000-4000-8000-000000000001',other='20000000-0000-4000-8000-000000000001',old='30000000-0000-4000-8000-000000000001';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$3),($2,$3)',[a,b,'fixture-a']);
 await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[old,a]);
 await db.query('update auth.users set encrypted_password=$2 where id=$1',[a,'fixture-b']);
 assert.equal((await db.query('select count(*)::int as n from auth.sessions where user_id=$1',[a])).rows[0].n,0);
 const started=(await db.query("select clock_timestamp()::text as t")).rows[0].t;
 await db.query('insert into auth.sessions(id,user_id) values($1,$2),($3,$4)',[s,a,other,b]);
 const fin=async(user,session,time,version)=>(await db.query('select app.experimental_finalize_password($1,$2,$3::timestamptz,$4) as ok',[user,session,time,version])).rows[0].ok;
 assert.equal(await fin(a,old,started,1),false);
 assert.equal(await fin(a,other,started,1),false);
 assert.equal(await fin(a,s,started,0),false);
 assert.equal(await fin(a,s,started,2),false);
 assert.equal(await fin(a,s,'2000-01-01T00:00:00Z',1),false);
 assert.equal(await fin(a,s,'2100-01-01T00:00:00Z',1),false);
 assert.equal((await db.query('select must_change from app.accounts where user_id=$1',[a])).rows[0].must_change,true);
 assert.equal(await fin(a,s,started,1),true);
 assert.equal(await fin(a,s,started,1),false);
 await db.query("select set_config('fixture.sub',$1,false),set_config('fixture.claims',$2,false)",[a,JSON.stringify({sub:a,session_id:s,aal:'aal1'})]);
 assert.equal((await db.query("select app.gate('owner') as id")).rows[0].id,a);
 // A subsequent provider reset revokes the old session and increments version.
 await db.query('update auth.users set encrypted_password=$2 where id=$1',[a,'fixture-c']);
 assert.equal(await fin(a,s,started,1),false);
 assert.deepEqual((await db.query('select must_change,pw_version from app.accounts where user_id=$1',[a])).rows[0],{must_change:true,pw_version:2});
 await assert.rejects(db.query("select app.gate('owner')"),e=>e.code==='42501');
 // Even a newer session cannot unlock with a pre-reset version or start time.
 const started2=(await db.query('select clock_timestamp()::text as t')).rows[0].t;
 await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[old,a]);
 assert.equal(await fin(a,old,started2,1),false);
 assert.equal(await fin(a,old,started,2),false);
 assert.equal(await fin(a,old,started2,2),true);
 console.log('Observed-schema password finalize local fixture passed: version/session/time checks and repeat/reset denial; no real provider, concurrent connections or trusted caller.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
