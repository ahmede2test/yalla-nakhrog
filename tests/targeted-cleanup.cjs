// Disposable in-memory fixture: never connects to Supabase.
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create schema app_private; create schema yn_test;
 create table app_private.place_drafts(id uuid primary key,owner_id uuid,deleted_at timestamptz);
 create table app_private.place_submissions(id uuid primary key,draft_id uuid references app_private.place_drafts(id) on delete restrict,owner_id uuid,status text);
 create table app_private.submission_extras(submission_id uuid primary key references app_private.place_submissions(id) on delete restrict,branches jsonb,offers jsonb);
 create table yn_test.drafts(draft_id uuid primary key references app_private.place_drafts(id) on delete cascade);
 create table app_private.draft_branches(draft_id uuid references app_private.place_drafts(id) on delete cascade);
 create table app_private.draft_offers(draft_id uuid references app_private.place_drafts(id) on delete cascade);
 create table app_private.draft_images(draft_id uuid references app_private.place_drafts(id) on delete cascade);
 create table app_private.owner_catalog_places(draft_id uuid references app_private.place_drafts(id),submission_id uuid references app_private.place_submissions(id));
 create table app_private.review_events(submission_id uuid references app_private.place_submissions(id));
 create table app_private.submission_images(submission_id uuid references app_private.place_submissions(id));
 insert into app_private.place_drafts values
 ('8e9388ce-d9ec-4375-ac9f-570c39704fbd','ccf97a98-3567-4a1b-a554-4d41eef5b48f',null),
 ('12bd6e4e-7ec2-471c-b159-8b6ebd9b57c2','1e7345d6-e935-49d5-b830-3ec9f39fade6',null),
 ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','ccf97a98-3567-4a1b-a554-4d41eef5b48f',null);
 insert into app_private.place_submissions values
 ('42380d73-ae53-4b59-8087-ef1a2420a69c','8e9388ce-d9ec-4375-ac9f-570c39704fbd','ccf97a98-3567-4a1b-a554-4d41eef5b48f','pending'),
 ('051fbec3-f2d6-4bcd-bc00-b80831924804','12bd6e4e-7ec2-471c-b159-8b6ebd9b57c2','1e7345d6-e935-49d5-b830-3ec9f39fade6','pending');
 insert into app_private.submission_extras select id,'[]','[]' from app_private.place_submissions;
 insert into yn_test.drafts select id from app_private.place_drafts where id<>'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';`);
 const sql=fs.readFileSync('experiments/draft-text-validation/targeted-test-cleanup.sql','utf8');
 await db.exec("insert into app_private.draft_branches values('8e9388ce-d9ec-4375-ac9f-570c39704fbd')");
 await assert.rejects(db.exec(sql),/Cleanup cancelled/);await db.exec('rollback');
 assert.equal((await db.query('select count(*)::int n from app_private.place_drafts')).rows[0].n,3);
 await db.exec('delete from app_private.draft_branches');await db.exec(sql);
 assert.deepEqual((await db.query('select id::text from app_private.place_drafts')).rows,[{id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'}]);
 for(const table of ['app_private.place_submissions','app_private.submission_extras','yn_test.drafts'])assert.equal((await db.query(`select count(*)::int n from ${table}`)).rows[0].n,0);
 console.log('Targeted cleanup fixture: unexpected dependency aborts; specified rows removed and unrelated draft preserved.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
