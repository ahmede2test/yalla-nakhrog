'use strict';
// PGlite fixture, synthetic claims and reconstructed schema. No Supabase.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
const {previewCsv}=require('../src/lib/server/csv-review-preview.cjs');
const {exerciseCsvSqlGuard}=require('./csv-sql-guard-corpus.cjs');
(async()=>{const db=new PGlite();try{
 for(const f of ['auth-fixture.sql','workflow-fixture.sql','workflow-rpc-experiment.sql','workflow-csv-experiment.sql'])await db.exec(fs.readFileSync('experiments/production-observed-core/'+f,'utf8'));
 await exerciseCsvSqlGuard(value=>db.query('select app.experimental_validate_csv_row($1::jsonb)',[JSON.stringify(value)]));
 const grants=(await db.query("select has_function_privilege('anon','app.experimental_validate_csv_row(jsonb)','execute') as anon_ok,has_function_privilege('authenticated','app.experimental_validate_csv_row(jsonb)','execute') as user_ok")).rows[0];
 assert.deepEqual(grants,{anon_ok:false,user_ok:false});

 const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',admin='cccccccc-cccc-4ccc-cccc-cccccccccccc',session='33333333-3333-4333-8333-333333333333',batch='44444444-4444-4444-8444-444444444444';
 for(const id of [owner,other,admin]){await db.query('insert into auth.users(id) values($1)',[id]);await db.query("update app.accounts set must_change=false,pw_changed_at=now()-interval '1 hour' where user_id=$1",[id]);}
 await db.query("update app.accounts set role='admin' where user_id=$1",[admin]);await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,admin]);
 async function run(role,id,aal,sql,args=[]){await db.exec('begin');try{await db.exec('set local role '+role);await db.query("select set_config('fixture.sub',$1,true),set_config('fixture.claims',$2,true)",[id||'',JSON.stringify({sub:id,session_id:session,aal})]);const r=await db.query(sql,args);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 const preview=previewCsv(Buffer.from('name,category,address,phone,hours,description\nمكان تجريبي,cafe,عنوان تجريبي,+201000000000,يومياً,وصف تجريبي\nمكان ثان,cafe,عنوان تجريبي,,يومياً,وصف تجريبي\n'));
 assert(preview.every(x=>x.errors.length===0));const rows=preview.map(x=>x.value),row=rows[0];
 assert.equal(previewCsv(Buffer.from('name,category,address,phone,hours,description\nمكان,cafe,عنوان,bad,يومياً,وصف\n'))[0].errors[0],'PHONE');
 const call=(id,aal,key,target,data)=>run('authenticated',id,aal,'select public.experimental_csv_import($1,$2,$3::jsonb) as n',[key,target,JSON.stringify(data)]);
 await assert.rejects(run('anon',null,null,'select public.experimental_csv_import($1,$2,$3::jsonb)',[batch,owner,JSON.stringify(rows)]),e=>e.code==='42501');
 await assert.rejects(call(admin,'aal1',batch,owner,rows),e=>e.code==='42501');
 await assert.rejects(call(owner,'aal2',batch,owner,rows),e=>e.code==='42501');
 await assert.rejects(call(admin,'aal2',batch,admin,rows),e=>e.code==='22023');
 await assert.rejects(call(admin,'aal2',batch,owner,[row,{...row,name:''}]),e=>e.code==='22023');
 await assert.rejects(call(admin,'aal2',batch,owner,[row,{...row,description:'مريب\u202e'}]),e=>e.code==='22023');
 assert.equal((await db.query('select count(*)::int n from app.places')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from app.experimental_csv_receipts')).rows[0].n,0);
 for(const invalid of [[],[null],[{...row,extra:'x'}],[{...row,phone:'bad'}],[{...row,name:'  اسم  '}],Array(101).fill(row)])await assert.rejects(call(admin,'aal2',batch,owner,invalid),e=>e.code==='22023');
 // A failure after inserting rows still rolls back the batch, rows, submissions and audit.
 await db.exec("create function app.fixture_csv_audit_failure() returns trigger language plpgsql as $$begin raise exception 'fixture error'; end$$; create trigger fixture_csv_audit_failure before insert on app.audit for each row execute function app.fixture_csv_audit_failure()");
 await assert.rejects(call(admin,'aal2',batch,owner,rows));
 assert.equal((await db.query('select count(*)::int n from app.places')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from app.submissions')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from app.experimental_csv_receipts')).rows[0].n,0);
 await db.exec('drop trigger fixture_csv_audit_failure on app.audit');
 assert.equal((await call(admin,'aal2',batch,owner,rows))[0].n,2);
 assert.equal((await call(admin,'aal2',batch,owner,rows))[0].n,2);
 await assert.rejects(call(admin,'aal2',batch,owner,[row]),e=>e.code==='23505');
 await assert.rejects(call(admin,'aal2',batch,other,rows),e=>e.code==='23505');
 assert.deepEqual((await db.query('select owner_id,name,published from app.places order by name')).rows.map(x=>[x.owner_id,x.published]),[[owner,null],[owner,null]]);
 assert.equal((await db.query("select count(*)::int n from app.submissions where status='pending'")).rows[0].n,2);
 assert.equal((await db.query("select count(*)::int n from app.audit where action='csv_import'")).rows[0].n,1);
 await assert.rejects(run('authenticated',admin,'aal2','select * from app.experimental_csv_receipts'),e=>e.code==='42501');
 // The receipt contains identifiers and count, not a second copy of phone or file content.
 const receipt=(await db.query('select to_jsonb(r) as v from app.experimental_csv_receipts r where batch_id=$1',[batch])).rows[0].v;
 assert.deepEqual(Object.keys(receipt).sort(),['actor','batch_id','imported_count','owner_id','submission_ids']);
 assert.equal(receipt.submission_ids.length,2);assert(!JSON.stringify(receipt).includes(row.phone));assert(!JSON.stringify(receipt).includes(row.name));
 // Draft edits and review status changes do not replace the original reviewed snapshots.
 const first=receipt.submission_ids[0];await db.query("update app.places set name='تعديل محلي' where id=(select place_id from app.submissions where id=$1)",[first]);
 assert.equal((await call(admin,'aal2',batch,owner,rows))[0].n,2);
 await run('authenticated',admin,'aal2','select public.experimental_review($1,$2,$3)',[first,'approved','']);
 assert.equal((await call(admin,'aal2',batch,owner,rows))[0].n,2);
 // A mutated snapshot conflicts; a missing snapshot fails closed instead of confirming.
 const original=(await db.query('select snapshot from app.submissions where id=$1',[first])).rows[0].snapshot;
 await db.query("update app.submissions set snapshot=jsonb_set(snapshot,'{phone}',to_jsonb('changed'::text)) where id=$1",[first]);
 await assert.rejects(call(admin,'aal2',batch,owner,rows),e=>e.code==='23505');
 await db.query('update app.submissions set snapshot=$2::jsonb where id=$1',[first,JSON.stringify(original)]);
 await db.query('delete from app.submissions where id=$1',[first]);
 await assert.rejects(call(admin,'aal2',batch,owner,rows),e=>e.code==='P0001');

 console.log('Observed-core CSV experiment: input guards, gated importer, exact-payload idempotency, pending snapshots and rollback on PGlite fixture. No real Supabase.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
