// PGlite fixture with simulated claims; no remote DB or live auth.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
 for(const f of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql','20261221142926_private_review_workflow.sql','20261221143459_staging_rate_limits.sql','20261222112351_test_draft_address_hours_coordinates.sql','20261222112404_test_private_place_images.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
 await db.exec(fs.readFileSync('experiments/jwt-owner-images/private-images.sql','utf8'));
 const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';await db.query('insert into auth.users values($1),($2)',[owner,other]);
 async function as(role,user,sql,args=[]){await db.exec('begin');try{await db.exec(`set local role ${role}`);if(user)await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role})]);const result=await db.query(sql,args);await db.exec('commit');return result.rows}catch(e){await db.exec('rollback');throw e}}
 const call=(who,sql,args)=>as('authenticated',who,sql,args);
 const draft=(await call(owner,"insert into app_private.place_drafts(owner_id,name,category) values($1,'تجربة','cafe') returning id",[owner]))[0].id;
 await assert.rejects(as('anon',null,'select * from public.journey_image_list($1)',[draft]),e=>e.code==='42501');
 const bytes=Buffer.from('synthetic fixture').toString('base64');const first=(await call(owner,'select * from public.journey_image_create($1,$2)',[draft,bytes]))[0].id;
 assert.equal((await call(owner,'select * from public.journey_image_list($1)',[draft])).length,1);assert.equal((await call(other,'select * from public.journey_image_list($1)',[draft])).length,0);assert.equal((await call(other,'select * from public.journey_image_get($1,$2)',[draft,first])).length,0);assert.equal((await call(other,'select public.journey_image_delete($1,$2) as result',[draft,first]))[0].result,false);
 await assert.rejects(call(other,'select * from public.journey_image_create($1,$2)',[draft,bytes]),e=>e.code==='42501');assert.equal(Buffer.from((await call(owner,'select * from public.journey_image_get($1,$2)',[draft,first]))[0].data,'base64').toString(),'synthetic fixture');
 for(let n=0;n<3;n++)await call(owner,'select * from public.journey_image_create($1,$2)',[draft,bytes]);await assert.rejects(call(owner,'select * from public.journey_image_create($1,$2)',[draft,bytes]),e=>e.code==='23514');
 const submission=(await call(owner,'insert into app_private.place_submissions(owner_id,draft_id) values($1,$2) returning id',[owner,draft]))[0].id;assert.equal((await db.query('select count(*)::int as n from app_private.submission_images where submission_id=$1',[submission])).rows[0].n,4);
 assert.equal((await call(owner,'select public.journey_image_delete($1,$2) as result',[draft,first]))[0].result,true);assert.equal((await call(owner,'select * from public.journey_image_list($1)',[draft])).length,3);assert.equal((await db.query('select count(*)::int as n from app_private.submission_images where submission_id=$1',[submission])).rows[0].n,4);
 await assert.rejects(call(owner,'select * from public.journey_image_create($1,$2)',[draft,'x'.repeat(1398105)]),e=>e.code==='22023');
 console.log('Private image RPC fixture: owner isolation, maximum count, snapshots and delete passed. Direct RPC bytes remain untrusted; not deployed.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
