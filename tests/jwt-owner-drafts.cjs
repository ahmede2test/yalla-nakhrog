// Database policy simulation only, not a live PostgREST JWT test.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
 for(const f of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql','20261221143459_staging_rate_limits.sql','20261222112351_test_draft_address_hours_coordinates.sql']){
  if(f==='20261222112351_test_draft_address_hours_coordinates.sql')break;
  await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
 }
 // The address migration also updates submissions; create that dependency first.
 await db.exec(fs.readFileSync('supabase/migrations/20261221142926_private_review_workflow.sql','utf8'));
 await db.exec(fs.readFileSync('supabase/migrations/20261222112351_test_draft_address_hours_coordinates.sql','utf8'));
 await db.exec(fs.readFileSync('supabase/migrations/20261222130439_jwt_journey_drafts.sql','utf8'));await db.exec(fs.readFileSync('supabase/migrations/20261222130453_jwt_journey_reviews.sql','utf8'));
 const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002';await db.query('insert into auth.users values($1),($2)',[a,b]);
 async function as(role,user,fn){await db.exec('begin');await db.exec(`set local role ${role}`);if(user)await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role})]);try{let result=await fn();await db.exec('commit');return result}catch(e){await db.exec('rollback');throw e}}
 const args=['مكان تجريبي','cafe','وصف','عنوان','مواعيد',null,null];
 await assert.rejects(as('anon',null,()=>db.query('select * from public.journey_draft_list()')));
 const item=(await as('authenticated',a,()=>db.query('select * from public.journey_draft_create($1,$2,$3,$4,$5,$6,$7)',args))).rows[0];assert.equal(item.name,args[0]);
 assert.equal((await as('authenticated',a,()=>db.query('select * from public.journey_draft_list()'))).rows.length,1);
 assert.equal((await as('authenticated',b,()=>db.query('select * from public.journey_draft_list()'))).rows.length,0);
 assert.equal((await as('authenticated',b,()=>db.query('select * from public.journey_draft_update($1,$2,$3,$4,$5,$6,$7,$8)',[item.id,...args]))).rows.length,0);
 assert.equal((await as('authenticated',b,()=>db.query('select public.journey_draft_delete($1) as deleted',[item.id]))).rows[0].deleted,false);
 assert.equal((await as('authenticated',a,()=>db.query('select * from public.journey_draft_update($1,$2,$3,$4,$5,$6,$7,$8)',[item.id,'تعديل',...args.slice(1)]))).rows[0].name,'تعديل');
 await db.query('insert into app_private.reviewers(user_id) values($1)',[b]);
 const submission=(await as('authenticated',a,()=>db.query('select * from public.journey_submission_create($1)',[item.id]))).rows[0];
 assert.equal((await as('authenticated',a,()=>db.query('select * from public.journey_submission_list()'))).rows.length,1);
 await assert.rejects(as('authenticated',a,()=>db.query('select * from public.journey_review_queue()')),e=>e.code==='42501');
 await db.query('insert into app_private.reviewers(user_id) values($1)',[a]);
 assert.equal((await as('authenticated',a,()=>db.query('select * from public.journey_review_queue()'))).rows.length,0);
 assert.equal((await as('authenticated',a,()=>db.query("select * from public.journey_review_decide($1,'approved','')",[submission.id]))).rows.length,0);
 assert.equal((await as('authenticated',b,()=>db.query('select * from public.journey_review_queue()'))).rows.length,1);
 await assert.rejects(as('authenticated',b,()=>db.query("select * from public.journey_review_decide($1,'rejected','   ')",[submission.id])),e=>e.code==='22023');
 const result=(await as('authenticated',b,()=>db.query("select * from public.journey_review_decide($1,'rejected','بيانات ناقصة')",[submission.id]))).rows[0];assert.equal(result.status,'rejected');assert.equal(result.decision_note,'بيانات ناقصة');
 assert.equal((await as('authenticated',b,()=>db.query('select * from public.journey_review_queue()'))).rows.length,0);
 await assert.rejects(as('authenticated',a,()=>db.query('select public.journey_draft_delete($1) as deleted',[item.id])),e=>['23503','23001'].includes(e.code));
 await db.query("insert into app_private.user_request_limits(user_id,window_start,request_count) values($1,date_trunc('minute',now()),61) on conflict(user_id) do update set window_start=excluded.window_start,request_count=61",[b]);
 await assert.rejects(as('authenticated',b,()=>db.query('select * from public.journey_draft_list()')),e=>e.code==='P0001');
 console.log('JWT RPC prototype: draft/review isolation, rejection reason, no anonymous access and quota enforcement passed (PGlite simulated claims only).');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
