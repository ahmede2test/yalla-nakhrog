'use strict';
// Offline integration: actual CSV parser -> orchestration -> candidate SQL in
// disposable PGlite. Claims/role assignment are simulated; no HTTP, actual
// Supabase Auth, signed JWT, network, Vercel or shared database is involved.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
const {importCsvForReview}=require('../experiments/production-candidate/csv-import-orchestration.cjs');
const {csvBatchStatus}=require('../experiments/production-candidate/csv-import-status.cjs');
const {csvBatchReceipt}=require('../experiments/production-candidate/csv-import-receipt.cjs');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;
 insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),('cccccccc-cccc-4ccc-cccc-cccccccccccc');`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql','010_bound_auth_sessions.sql','011_atomic_password_finalize.sql','012_csv_batch_status.sql','013_csv_atomic_receipt.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const admin='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',reviewer='cccccccc-cccc-4ccc-cccc-cccccccccccc';
 await db.query('insert into yn_owner_candidate.password_gate(user_id,must_change,password_generation) values($1,false,1),($2,false,1),($3,false,1)',[admin,other,reviewer]);
 await db.query('insert into yn_owner_candidate.csv_importers values($1)',[admin]);await db.query('insert into yn_owner_candidate.reviewers values($1)',[reviewer]);
 const sessions={[admin]:'20000000-0000-4000-8000-000000000001',[other]:'20000000-0000-4000-8000-000000000002',[reviewer]:'20000000-0000-4000-8000-000000000003'};
 // Privileged fixture simulates the not-yet-implemented verified-login binder.
 for(const uid of [admin,other,reviewer]){const [{t}]=(await db.query('select clock_timestamp()::text as t')).rows;const [r]=(await db.query('select yn_owner_candidate.candidate_bind_session($1,$2,$3::timestamptz) as ok',[uid,sessions[uid],t])).rows;assert.equal(r.ok,true)}
 async function run(uid,aal,sql,params=[]){await db.exec('begin');try{await db.exec('set local role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[uid,JSON.stringify({sub:uid,aal,session_id:sessions[uid]})]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 let calls=0;
 // Fixture models a server-created executor bound to one verified identity.
 const executor=uid=>async({batchId,rows})=>{calls++;const [r]=await run(uid,'aal2','select yn_owner_candidate.candidate_csv_import($1,$2::jsonb) as count',[batchId,JSON.stringify(rows)]);return r.count};
 const principal={userId:admin,aal:'aal2',canImport:true,mustChange:false};
 const batchId='10000000-0000-4000-8000-000000000001',batch2='10000000-0000-4000-8000-000000000002';
 const header='name,category,address,phone,hours,description\n';
 const bytes=Buffer.from(header+'"  مقهى    النيل  ",cafe,"شارع، مصر",+٢٠١٢٣,"كل يوم","سطر أول\nسطر ثان"\nمطعم تجريبي,restaurant,,123,,\n');
 // A malformed cell never reaches the SQL executor or leaves a partial draft.
 const invalid=await importCsvForReview({principal,batchId,bytes:Buffer.from(header+'اسم,cafe,,,,\n,other,,,,\n'),execute:executor(admin)});
 assert.equal(invalid.status,422);assert.equal(calls,0);assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,0);
 // A forged application flag cannot replace the independently enforced database role.
 const forged=await importCsvForReview({principal:{...principal,userId:other},batchId,bytes,execute:executor(other)});
 assert.equal(forged.status,403);assert.equal((await db.query('select id from yn_owner_candidate.submissions')).rows.length,0);
 const statusExecutor=(uid,aal='aal2')=>async({batchId})=>(await run(uid,aal,'select yn_owner_candidate.candidate_csv_batch_status($1) as status',[batchId]))[0].status;
 const check=(uid,id,aal='aal2',p=principal)=>csvBatchStatus({principal:p,batchId:id,execute:statusExecutor(uid,aal)});
 assert.deepEqual(await check(admin,batchId),{status:200,result:'UNRESOLVED'});
 // Simulate a lost response *after* the DB committed. Status is evidence of
 // a marker, not evidence of file contents, and missing is never 'failed'.
 const lostResponse=async args=>{await executor(admin)(args);throw Error('simulated lost response')};
 const success=await importCsvForReview({principal,batchId,bytes,execute:lostResponse});assert.equal(success.status,503);
 assert.deepEqual(await check(admin,batchId),{status:200,result:'COMMITTED_MARKER'});
 assert.deepEqual(await check(admin,batch2),{status:200,result:'UNRESOLVED'});
 assert.deepEqual(await check(other,batchId),{status:403,error:'NOT_AUTHORIZED'});
 await db.query('insert into yn_owner_candidate.csv_importers values($1)',[other]);
 assert.deepEqual(await check(other,batchId,'aal2',{...principal,userId:other}),{status:200,result:'UNRESOLVED'});
 // Direct marker forging and assuming the definer role must both fail.
 await assert.rejects(run(other,'aal2','insert into yn_owner_candidate.csv_import_batches(batch_id,imported_count) values($1,1)',[batch2]),e=>e.code==='42501');
 // PGlite runs as a superuser session, so SET ROLE cannot model a real
 // authenticated login here. Check the membership direction explicitly.
 assert.equal((await db.query("select pg_has_role('authenticated','yn_candidate_csv_writer','member') as allowed")).rows[0].allowed,false);
 assert.deepEqual(await check(other,batch2,'aal2',{...principal,userId:other}),{status:200,result:'UNRESOLVED'});
 async function receipt(uid,id,aal='aal2'){return (await run(uid,aal,'select * from yn_owner_candidate.candidate_csv_receipt($1)',[id]))[0]}
 assert.deepEqual(await receipt(admin,batchId),{state:'committed',imported_count:2});
 const checkReceipt=(id,exec=async({batchId})=>receipt(admin,batchId))=>csvBatchReceipt({principal,batchId:id,execute:exec});
 assert.deepEqual(await checkReceipt(batchId),{status:200,result:'COMMITTED',imported:2});
 assert.deepEqual(await checkReceipt(batch2),{status:200,result:'UNRESOLVED'});
 for(const bad of [{state:'committed',imported_count:0},{state:'committed',imported_count:501},{state:'committed',imported_count:'2'},{state:'unresolved',imported_count:0},null])
  assert.deepEqual(await checkReceipt(batchId,async()=>bad),{status:503,error:'RECEIPT_UNAVAILABLE'});
 assert.deepEqual(await checkReceipt(batchId,async()=>{throw Error('offline')}),{status:503,error:'RECEIPT_UNAVAILABLE'});
 assert.deepEqual(await csvBatchReceipt({principal:{...principal,aal:'aal1'},batchId,execute:async()=>{throw Error('must not run')}}),{status:403,error:'NOT_AUTHORIZED'});

 assert.deepEqual(await receipt(other,batchId),{state:'unresolved',imported_count:null});
 assert.deepEqual(await receipt(admin,batch2),{state:'unresolved',imported_count:null});
 await assert.rejects(receipt(admin,batchId,'aal1'),e=>e.code==='42501');
 // Rejected rows roll back both their drafts and receipt.
 const invalidRows=[{name:'مقهى صالح',category:'cafe',address:'',phone:'',hours:'',description:''},{name:'',category:'cafe',address:'',phone:'',hours:'',description:''}];
 await assert.rejects(run(admin,'aal2','select yn_owner_candidate.candidate_csv_import($1,$2::jsonb)',[batch2,JSON.stringify(invalidRows)]));
 assert.deepEqual(await receipt(admin,batch2),{state:'unresolved',imported_count:null});
 assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,2);
 const props=(await db.query("select rolcanlogin,rolsuper,rolcreaterole,rolcreatedb,rolbypassrls from pg_roles where rolname='yn_candidate_csv_writer'")).rows[0];
 assert.deepEqual(props,{rolcanlogin:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false});
 assert.equal((await db.query("select has_schema_privilege('yn_candidate_csv_writer','yn_owner_candidate','CREATE') as allowed")).rows[0].allowed,false);
 assert.equal((await db.query("select has_column_privilege('authenticated','yn_owner_candidate.csv_import_batches','batch_id','INSERT') as allowed")).rows[0].allowed,false);
 await assert.rejects(run(admin,'aal2','update yn_owner_candidate.csv_import_batches set imported_count=3 where batch_id=$1',[batchId]),e=>e.code==='42501');
 await assert.rejects(run(admin,'aal2','delete from yn_owner_candidate.csv_import_batches where batch_id=$1',[batchId]),e=>e.code==='42501');
 await assert.rejects(run(admin,'aal2','select yn_owner_candidate.candidate_csv_batch_status(null)'),e=>e.code==='22023');
 await db.exec('begin; set local role anon');try{await assert.rejects(db.query('select yn_owner_candidate.candidate_csv_batch_status($1)',[batchId]),e=>e.code==='42501')}finally{await db.exec('rollback')}
 assert.deepEqual(await check(admin,batchId,'aal1'),{status:403,error:'NOT_AUTHORIZED'});
 assert.deepEqual(await csvBatchStatus({principal,batchId,execute:async()=>{throw Error('unavailable')}}),{status:503,error:'STATUS_UNAVAILABLE'});
 assert.deepEqual(await csvBatchStatus({principal,batchId,execute:async()=>null}),{status:503,error:'STATUS_UNAVAILABLE'});
 const own=await run(admin,'aal2','select name,category,address,phone,hours,description,status from yn_owner_candidate.submissions order by name');assert.equal(own.length,2);
 const cafe=own.find(x=>x.category==='cafe');assert.equal(cafe.name,'مقهى النيل');assert.equal(cafe.address,'شارع، مصر');assert.equal(cafe.phone,'+٢٠١٢٣');assert.equal(cafe.description,'سطر أول\nسطر ثان');assert(own.every(x=>x.status==='pending'));
 assert.equal((await run(other,'aal2','select id from yn_owner_candidate.submissions')).length,0);
 assert.equal((await run(reviewer,'aal2','select id from yn_owner_candidate.submissions')).length,2);
 // Replaying the same marker cannot add anything in this sequential test.
 const duplicate=await importCsvForReview({principal,batchId,bytes,execute:executor(admin)});assert.equal(duplicate.status,409);
 assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,2);
 // Stale application-side information cannot override a gate closed in the DB.
 await db.query('update yn_owner_candidate.password_gate set must_change=true where user_id=$1',[admin]);
 assert.deepEqual(await check(admin,batchId),{status:403,error:'NOT_AUTHORIZED'});
 const closed=await importCsvForReview({principal,batchId:batch2,bytes,execute:executor(admin)});assert.equal(closed.status,403);
 assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,2);
 // A freshly opened gate does not make an old bound session valid after password reset.
 await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-next-version',admin]);
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[admin]);
 assert.deepEqual(await check(admin,batchId),{status:403,error:'NOT_AUTHORIZED'});
 const stale=await importCsvForReview({principal,batchId:batch2,bytes,execute:executor(admin)});assert.equal(stale.status,403);
 assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,2);
 console.log('Offline atomic CSV receipt: isolated definer role, forged marker denial, rollback, receipt isolation and replay passed; mocked claims, no real Auth or concurrent transactions.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
