const assert=require('node:assert/strict');const fs=require('node:fs');const {PGlite}=require('@electric-sql/pglite');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
 for(const f of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql','20261221142926_private_review_workflow.sql','20261222112423_test_draft_branches_offers.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
 const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002';await db.query('insert into auth.users values($1),($2)',[a,b]);
 async function as(user,fn){await db.exec('begin;set local role authenticated');try{await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role:'authenticated'})]);const r=await fn();await db.exec('commit');return r}catch(e){await db.exec('rollback');throw e}}
 const draft=(await as(a,()=>db.query("insert into app_private.place_drafts(owner_id,name,category) values($1,'test','cafe') returning id",[a]))).rows[0].id;
 await assert.rejects(as(b,()=>db.query("insert into app_private.draft_branches(draft_id,owner_id,name,address) values($1,$2,'x','x')",[draft,b])));
 for(let i=0;i<10;i++)await as(a,()=>db.query("insert into app_private.draft_branches(draft_id,owner_id,name,address) values($1,$2,'branch','address')",[draft,a]));
 await assert.rejects(as(a,()=>db.query("insert into app_private.draft_branches(draft_id,owner_id,name,address) values($1,$2,'x','x')",[draft,a])));
 await assert.rejects(as(a,()=>db.query("insert into app_private.draft_offers(draft_id,owner_id,title,starts_on,ends_on) values($1,$2,'offer','2026-02-02','2026-01-01')",[draft,a])));
 await as(a,()=>db.query("insert into app_private.draft_offers(draft_id,owner_id,title,starts_on,ends_on) values($1,$2,'original','2026-01-01','2026-02-01')",[draft,a]));
 for(let i=0;i<19;i++)await as(a,()=>db.query("insert into app_private.draft_offers(draft_id,owner_id,title,starts_on,ends_on) values($1,$2,'offer','2026-01-01','2026-02-01')",[draft,a]));
 await assert.rejects(as(a,()=>db.query("insert into app_private.draft_offers(draft_id,owner_id,title,starts_on,ends_on) values($1,$2,'offer','2026-01-01','2026-02-01')",[draft,a])));
 assert.equal((await as(b,()=>db.query('select * from app_private.draft_branches'))).rows.length,0);
 assert.equal((await as(b,()=>db.query('delete from app_private.draft_offers returning id'))).rows.length,0);
 const submission=(await as(a,()=>db.query('insert into app_private.place_submissions(draft_id,owner_id) values($1,$2) returning id',[draft,a]))).rows[0].id;
 await as(a,()=>db.query("update app_private.draft_offers set title='changed'"));
 const snap=(await as(a,()=>db.query('select * from app_private.submission_extras where submission_id=$1',[submission]))).rows[0];assert.equal(snap.branches.length,10);assert.equal(snap.offers.length,20);assert(snap.offers.some(o=>o.title==='original'));assert(!snap.offers.some(o=>o.title==='changed'));
 assert.equal((await as(b,()=>db.query('select * from app_private.submission_extras'))).rows.length,0);
 await assert.rejects(as(a,()=>db.query("update app_private.submission_extras set offers='[]'::jsonb")));
 const disposable=(await as(a,()=>db.query("insert into app_private.place_drafts(owner_id,name,category) values($1,'delete test','cafe') returning id",[a]))).rows[0].id;await as(a,()=>db.query("insert into app_private.draft_branches(draft_id,owner_id,name,address) values($1,$2,'x','x')",[disposable,a]));await as(a,()=>db.query('delete from app_private.place_drafts where id=$1',[disposable]));
 console.log('draft extras: ownership, limits, dates and immutable snapshots passed (PGlite)');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
