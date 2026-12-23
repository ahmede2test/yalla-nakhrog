// One local database integration of the exact journey RPCs, RLS and publication
// reader. PGlite simulates identities: this is NOT a real Supabase JWT test.
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role yn_account_staging noinherit; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
  for(const f of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql','20261221142926_private_review_workflow.sql','20261221143459_staging_rate_limits.sql','20261221145517_editorial_candidates.sql','20261221145537_editorial_workflow.sql','20261221153414_public_catalog_foundation.sql','20261222112351_test_draft_address_hours_coordinates.sql','20261222120735_test_rejection_reason.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
  // The publication prototype mirrors the installed migration without its old cleanup changes.
  await db.exec(fs.readFileSync('experiments/owner-publication/owner-publication.sql','utf8'));
  for(const f of ['20261222125753_restricted_owner_catalog_reader.sql','20261222130439_jwt_journey_drafts.sql','20261222130453_jwt_journey_reviews.sql','20261222130503_jwt_journey_publications.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
  const owner='10000000-0000-4000-8000-000000000001',reviewer='10000000-0000-4000-8000-000000000002',other='10000000-0000-4000-8000-000000000003';
  await db.query('insert into auth.users values($1),($2),($3)',[owner,reviewer,other]);
  await db.query('insert into app_private.reviewers(user_id) values($1)',[reviewer]);
  async function as(role,user,sql,args=[]){await db.exec('begin');try{await db.exec(`set local role ${role}`);if(user)await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role})]);const result=await db.query(sql,args);await db.exec('commit');return result.rows}catch(error){await db.exec('rollback');throw error}}
  const call=(user,sql,args)=>as('authenticated',user,sql,args);
  const publicPlaces=()=>as('yn_account_staging',null,'select * from app_catalog.prototype_owner_places()');
  const draft=(await call(owner,'select * from public.journey_draft_create($1,$2,$3,$4,$5,$6,$7)',['مكان اختبار غير حقيقي','cafe','نبذة تجريبية','عنوان تجريبي','',null,null]))[0];
  assert.equal((await call(other,'select * from public.journey_draft_list()')).length,0);
  const first=(await call(owner,'select * from public.journey_submission_create($1)',[draft.id]))[0];
  assert.equal((await publicPlaces()).length,0);
  await assert.rejects(call(other,'select * from public.journey_review_queue()'),e=>e.code==='42501');
  await assert.rejects(call(reviewer,"select * from public.journey_review_decide($1,'rejected','  ')",[first.id]),e=>e.code==='22023');
  assert.equal((await call(reviewer,"select * from public.journey_review_decide($1,'rejected','عنوان ناقص')",[first.id]))[0].status,'rejected');
  assert.equal((await publicPlaces()).length,0);
  await call(owner,'select * from public.journey_draft_update($1,$2,$3,$4,$5,$6,$7,$8)',[draft.id,'مكان اختبار معدل','cafe','نبذة','عنوان جديد','',null,null]);
  const second=(await call(owner,'select * from public.journey_submission_create($1)',[draft.id]))[0];
  assert.equal((await call(reviewer,'select * from public.journey_review_queue()')).length,1);
  assert.equal((await call(reviewer,"select * from public.journey_review_decide($1,'approved','')",[second.id]))[0].status,'approved');
  const visible=await publicPlaces();assert.equal(visible.length,1);assert.equal(visible[0].name,'مكان اختبار معدل');
  assert.equal((await call(other,'select * from public.journey_publications()')).length,0);
  assert.equal((await call(other,'select public.journey_unpublish($1) as changed',[visible[0].id]))[0].changed,false);
  const pending=(await call(owner,'select * from public.journey_submission_create($1)',[draft.id]))[0];
  assert.equal((await call(owner,'select public.journey_unpublish($1) as changed',[visible[0].id]))[0].changed,true);
  assert.equal((await publicPlaces()).length,0);
  // Known phase-one blocker: a reviewed draft still has restrictive foreign keys.
  await assert.rejects(call(owner,'select public.journey_draft_delete($1)',[draft.id]),e=>['23503','23001'].includes(e.code));
  // Known consistency/security blocker: a pending revision can be approved after
  // unpublish and publish again. Reproduction only; not a success criterion.
  await call(reviewer,"select * from public.journey_review_decide($1,'approved','')",[pending.id]);
  assert.equal((await publicPlaces()).length,1);
  console.log('Local simulated journey passed through unpublish; deletion is blocked and later approval can republish. Phase one NOT complete.');
 }finally{await db.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
