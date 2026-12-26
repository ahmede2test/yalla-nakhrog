'use strict';
// Disposable local PGlite only. A previously forged marker must not be
// silently converted into an apparently trustworthy receipt.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;
 insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql','010_bound_auth_sessions.sql','011_atomic_password_finalize.sql','012_csv_batch_status.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 await db.query('insert into yn_owner_candidate.csv_import_batches(owner_id,batch_id) values($1,$2)',['aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','10000000-0000-4000-8000-000000000001']);
 await assert.rejects(db.exec(fs.readFileSync('experiments/production-candidate/013_csv_atomic_receipt.sql','utf8')),/requires an empty marker table/);await db.exec('rollback');
 assert.equal((await db.query("select count(*)::int as n from pg_roles where rolname='yn_candidate_csv_writer'")).rows[0].n,0);
 assert.equal((await db.query("select count(*)::int as n from information_schema.columns where table_schema='yn_owner_candidate' and table_name='csv_import_batches' and column_name='imported_count'")).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int as n from yn_owner_candidate.csv_import_batches')).rows[0].n,1);
 console.log('Local migration guard: old markers block candidate receipt; transaction changes not applied.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
