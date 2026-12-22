// PGlite fixture only: never contacts Supabase or deletes user data.
const {PGlite}=require('@electric-sql/pglite');const fs=require('fs');const assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
 for(const f of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
 const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';await db.query('insert into auth.users values($1),($2)',[owner,other]);
 async function as(user,fn){await db.exec('begin;set local role authenticated');try{await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role:'authenticated'})]);const result=await fn();await db.exec('commit');return result}catch(e){await db.exec('rollback');throw e}}
 const create=(user,name='fixture')=>as(user,()=>db.query("insert into app_private.place_drafts(owner_id,name,category) values($1,$2,'cafe') returning id",[user,name]));
 const initial=(await create(owner)).rows[0].id;await db.exec(fs.readFileSync('experiments/public-signup/draft-quota.sql','utf8'));
 for(let n=0;n<9;n++)await create(owner);
 await assert.rejects(create(owner),e=>e.code==='P0001'&&e.constraint==='owner_draft_quota');
 assert.equal((await db.query('select draft_count from app_private.owner_draft_quota where owner_id=$1',[owner])).rows[0].draft_count,10);
 await assert.rejects(as(other,()=>db.query("insert into app_private.place_drafts(owner_id,name,category) values($1,'spoof','cafe')",[owner])),e=>e.code==='42501');
 await assert.rejects(as(owner,()=>db.query('select * from app_private.owner_draft_quota')));
 await create(other);assert.equal((await db.query('select draft_count from app_private.owner_draft_quota where owner_id=$1',[other])).rows[0].draft_count,1);
 await as(owner,()=>db.query('delete from app_private.place_drafts where id=$1',[initial]));await create(owner);
 await assert.rejects(create(other,''));assert.equal((await db.query('select draft_count from app_private.owner_draft_quota where owner_id=$1',[other])).rows[0].draft_count,1);
 console.log('Draft quota prototype: owner isolation, preexisting rows, rollback, cap and deletion recovery passed (PGlite only; concurrency unverified).');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
