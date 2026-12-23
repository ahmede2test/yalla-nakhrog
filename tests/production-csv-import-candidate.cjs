'use strict';
// Experimental SQL/claims simulation only: no real Auth, PostgREST, UI or CSV upload.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;
 insert into auth.users values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb'),('cccccccc-cccc-4ccc-cccc-cccccccccccc'),('dddddddd-dddd-4ddd-dddd-dddddddddddd');`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','008_csv_import.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-cccc-cccccccccccc',d='dddddddd-dddd-4ddd-dddd-dddddddddddd';
 await db.query('insert into yn_owner_candidate.password_gate(user_id,must_change) values($1,false),($2,false),($3,true),($4,false)',[a,b,c,d]);
 await db.query('insert into yn_owner_candidate.csv_importers values($1),($2)',[a,c]);await db.query('insert into yn_owner_candidate.reviewers values($1),($2)',[a,d]);
 async function run(uid,aal,sql,params=[]){await db.exec('begin');try{await db.exec('set local role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[uid,JSON.stringify({sub:uid,aal})]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 const row={name:'مقهى النيل',category:'cafe',address:'الشارع',phone:'+٢٠١٢٣',hours:'كل يوم',description:'وصف'};
 const id='10000000-0000-4000-8000-000000000001',badid='10000000-0000-4000-8000-000000000002';
 const execute=(uid,aal,batch,rows)=>run(uid,aal,'select yn_owner_candidate.candidate_csv_import($1,$2::jsonb) as imported',[batch,JSON.stringify(rows)]);
 for(const [u,aal] of [[b,'aal2'],[a,'aal1'],[c,'aal2']])await assert.rejects(execute(u,aal,id,[row]),e=>e.code==='42501');
 await assert.rejects(execute(a,'aal2',badid,[row,{...row,address:'=1+1'}]),e=>e.code==='22023');
 assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,0);
 assert.equal((await db.query('select batch_id from yn_owner_candidate.csv_import_batches')).rows.length,0);
 for(const bad of [[],{},Array(501).fill(row),[{...row,description:'x'.repeat(1048577)}],[{}],[{...row,phone:123}],[{...row,owner_id:b}],[{...row,name:'\u202eغير صالح'}],[{...row,phone:'=123'}],[{...row,phone:'1'.repeat(31)}]])await assert.rejects(execute(a,'aal2',badid,bad));
 assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,0);
 assert.equal((await execute(a,'aal2',id,[row,{...row,name:'كافيه آخر'}]))[0].imported,2);
 const submissions=await run(a,'aal1','select id,name,status from yn_owner_candidate.submissions order by name');assert.equal(submissions.length,2);assert(submissions.every(s=>s.status==='pending'));
 assert.equal((await run(b,'aal2','select id from yn_owner_candidate.submissions')).length,0);
 assert.equal((await run(d,'aal2','select id from yn_owner_candidate.submissions')).length,2);
 assert.equal((await run(a,'aal2',"update yn_owner_candidate.submissions set status='approved' where id=$1 returning id",[submissions[0].id])).length,0);
 await assert.rejects(execute(a,'aal2',id,[row]),e=>e.code==='23505');
 assert.equal((await db.query('select id from yn_owner_candidate.drafts')).rows.length,2);
 console.log('Local candidate CSV transaction: simulated admin+AAL2, atomic pending-only imports, self-review denial and per-user idempotency marker. No UI or real Auth.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
