// Isolated PostgreSQL stage-one prototype tests; never touches a remote database.
// Identities are simulated claims, not real Supabase Auth or JWT verification.
const {spawn,execFileSync}=require('node:child_process'),{Client}=require('pg');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
(async()=>{const native=process.env.PG_NATIVE_DIR;if(!native)throw Error('Set PG_NATIVE_DIR to installed local PostgreSQL native directory');
 const bin=path.resolve(native,'bin'),lib=path.resolve(native,'lib'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'yn-security-pg-')),data=path.join(dir,'data');fs.chmodSync(dir,0o700);const env={...process.env,LD_LIBRARY_PATH:[lib,process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')};let server;const connections=[];
 try{execFileSync(path.join(bin,'initdb'),['-D',data,'-U','postgres','--no-locale','--encoding=UTF8','--auth=trust'],{env,stdio:'pipe'});const holder=net.createServer();await new Promise(r=>holder.listen(0,'127.0.0.1',r));const port=holder.address().port;await new Promise(r=>holder.close(r));server=spawn(path.join(bin,'postgres'),['-D',data,'-k',dir,'-p',String(port),'-c','listen_addresses=','-c','max_connections=30','-c','fsync=off'],{env,stdio:['ignore','ignore','pipe']});let log='';server.stderr.on('data',x=>log+=x);
 await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(Error('Startup timeout '+log)),15000);server.stderr.on('data',()=>{if(log.includes('database system is ready to accept connections')){clearTimeout(t);ok()}});server.once('exit',c=>{clearTimeout(t);fail(Error(`Postgres exited ${c}: ${log}`))})});
 async function connect(){const c=new Client({host:dir,port,user:'postgres',database:'postgres',statement_timeout:15000});await c.connect();connections.push(c);return c}const db=await connect(),r1=await connect(),r2=await connect();
 await db.query(`create role anon;create role authenticated;create role yn_account_staging noinherit;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
 for(const file of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql','20261221142926_private_review_workflow.sql','20261221143459_staging_rate_limits.sql','20261221145517_editorial_candidates.sql','20261221145537_editorial_workflow.sql','20261221153414_public_catalog_foundation.sql','20261222112351_test_draft_address_hours_coordinates.sql','20261222112404_test_private_place_images.sql','20261222112423_test_draft_branches_offers.sql','20261222120735_test_rejection_reason.sql'])await db.query(fs.readFileSync('supabase/migrations/'+file,'utf8'));
 // Preview publication schema only; intentionally excludes historical test cleanup functions.
 await db.query(fs.readFileSync('experiments/owner-publication/owner-publication.sql','utf8'));for(const file of ['20261222125753_restricted_owner_catalog_reader.sql','20261222130439_jwt_journey_drafts.sql','20261222130453_jwt_journey_reviews.sql','20261222130503_jwt_journey_publications.sql','20261222133810_reviewed_place_search_preview.sql'])await db.query(fs.readFileSync('supabase/migrations/'+file,'utf8'));

 // Install over a pre-existing pending submission, not just an empty fixture.
 const oldOwner='10000000-0000-4000-8000-000000000005',oldReviewer='10000000-0000-4000-8000-000000000006';
 await db.query('insert into auth.users values($1),($2)',[oldOwner,oldReviewer]);await db.query('insert into app_private.reviewers(user_id) values($1)',[oldReviewer]);
 await db.query('begin');await db.query('set local role authenticated');await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:oldOwner})]);
 const legacyDraft=(await db.query('select * from public.journey_draft_create($1,$2,$3,$4,$5,$6,$7)',['قديم','cafe','','','',null,null])).rows[0].id;
 const legacySubmission=(await db.query('select * from public.journey_submission_create($1)',[legacyDraft])).rows[0].id;await db.query('commit');
 await db.query(fs.readFileSync('supabase/migrations/20261223114449_stage_one_safe_owner_controls.sql','utf8'));
 await db.query(fs.readFileSync('supabase/migrations/20261223114819_stage_one_restrict_legacy_owner_readers.sql','utf8'));
 assert.equal((await db.query("select has_function_privilege('anon','app_catalog.prototype_owner_places()','execute') allowed")).rows[0].allowed,false);assert.equal((await db.query("select has_function_privilege('authenticated','app_catalog.prototype_owner_detail(uuid)','execute') allowed")).rows[0].allowed,false);assert.equal((await db.query("select has_function_privilege('yn_account_staging','app_catalog.prototype_owner_places()','execute') allowed")).rows[0].allowed,true);
 const hashes={active_journey_draft:'7de2e9af8b5966cec8194725a034cced',prototype_owner_unpublish:'408589b1beb97219fd1a8ee953aef761',prototype_publish_owner_approval:'91882231983801dc4961c6d6db7e9585',stamp_submission_generation:'1039d7e0988bc516713cf2b66822c5b0',journey_draft_delete:'43e2bad89758ffc35f2672b1d6bc70b5'};const funcs=(await db.query("select p.proname,md5(btrim(regexp_replace(p.prosrc,'[[:space:]]+',' ','g'))) hash from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='public' and p.proname='journey_draft_delete') or (n.nspname='app_private' and p.proname=any($1::text[]))",[Object.keys(hashes)])).rows;assert.equal(funcs.length,5);for(const f of funcs)assert.equal(f.hash,hashes[f.proname]);
 const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',reviewer='10000000-0000-4000-8000-000000000003',reviewer2='10000000-0000-4000-8000-000000000004';
 await db.query('insert into auth.users values($1),($2),($3),($4)',[owner,other,reviewer,reviewer2]);await db.query('insert into app_private.reviewers(user_id) values($1),($2)',[reviewer,reviewer2]);
 async function as(c,role,user,sql,args=[]){await c.query('begin');try{await c.query('set local role '+role);if(user)await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role})]);const result=await c.query(sql,args);await c.query('commit');return result.rows}catch(e){await c.query('rollback');throw e}}
 const call=(user,sql,args=[],c=db)=>as(c,'authenticated',user,sql,args),read=()=>as(db,'yn_account_staging',null,'select * from app_catalog.reviewed_place_search($1,$2,$3)',['','',0]);
 // Simulate an existing invalid row before NOT VALID: no row is rewritten.
 const oldInvalid=(await db.query("insert into app_private.place_drafts(owner_id,name,category,description) values($1,$2,'cafe','') returning id",[owner,'x'.repeat(100)])).rows[0].id;
 await db.query(fs.readFileSync('supabase/migrations/20261223120842_draft_text_constraints.sql','utf8'));
 assert.equal((await db.query('select length(name) n from app_private.place_drafts where id=$1',[oldInvalid])).rows[0].n,100);
 const rawCreate=(name,description)=>call(owner,'select * from public.journey_draft_create($1,$2,$3,$4,$5,$6,$7)',[name,'cafe',description,'','',null,null]);
 for(const [name,description] of [['ا'.repeat(81),''],['مقهى\nالقمر',''],['مقهى\rالقمر',''],['مقهى\u2028القمر',''],['مقهى','و'.repeat(1001)]]) await assert.rejects(rawCreate(name,description),e=>e.code==='23514');
 const allowed=await rawCreate('مقهى القمر','نبذة سليمة');assert.equal(allowed.length,1);
 await assert.rejects(db.query('update app_private.place_drafts set hours=$2 where id=$1',[oldInvalid,'updated']),e=>e.code==='23514');
 await db.query('update app_private.place_drafts set name=$2 where id=$1',[oldInvalid,'اسم مصحح']);
 console.log('Local constraint: long name, multiline name, long description rejected; valid Arabic input accepted; existing invalid row retained until updated.');

 const create=async (user=owner)=>(await call(user,'select * from public.journey_draft_create($1,$2,$3,$4,$5,$6,$7)',['تجربة','cafe','وصف','عنوان','',null,null]))[0].id;
 const submit=async draft=>(await call(owner,'select * from public.journey_submission_create($1)',[draft]))[0].id;
 const decide=(user,id,decision,note='',c=db)=>call(user,'select * from public.journey_review_decide($1,$2,$3)',[id,decision,note],c);
 // Older pending requests cannot bypass withdrawal safeguards; they can be rejected.
 await assert.rejects(decide(oldReviewer,legacySubmission,'approved'),e=>e.code==='P0001'&&e.message==='Submission withdrawn');
 assert.equal((await decide(oldReviewer,legacySubmission,'rejected','يرجى الإرسال من جديد'))[0].status,'rejected');
 const draft=await create(),otherDraft=await create(other);
 await assert.rejects(call(owner,'update app_private.place_drafts set deleted_at=now() where id=$1',[draft]),e=>e.code==='42501');
 await assert.rejects(call(owner,'update app_private.place_drafts set publication_generation=99 where id=$1',[draft]),e=>e.code==='42501');
 assert.equal((await call(other,'select app_private.active_journey_draft($1) as active',[draft]))[0].active,false);let sid=await submit(draft);await decide(reviewer,sid,'approved');let visible=await read();assert.equal(visible.length,1);let pub=visible[0].id;
 assert.equal((await call(other,'select public.journey_draft_delete($1) ok',[draft]))[0].ok,false);assert.equal((await call(other,'select public.journey_unpublish($1) ok',[pub]))[0].ok,false);
 // Unpublish invalidates a pending revision, but rejection is still permitted.
 const stale=await submit(draft);assert.equal((await call(owner,'select public.journey_unpublish($1) ok',[pub]))[0].ok,true);
 await assert.rejects(decide(reviewer,stale,'approved'),e=>e.code==='P0001'&&e.message==='Submission withdrawn');assert.equal((await read()).length,0);
 assert.equal((await decide(reviewer,stale,'rejected','لا يناسب'))[0].status,'rejected');assert.equal((await read()).length,0);
 // New submission after withdrawal is a fresh authorization to publish.
 sid=await submit(draft);await decide(reviewer,sid,'approved');visible=await read();assert.equal(visible.length,1);pub=visible[0].id;
 // Two reviewers race on the same pending revision: exactly one transition.
 sid=await submit(draft);const race=await Promise.all([decide(reviewer,sid,'approved','',r1),decide(reviewer2,sid,'approved','',r2)]);assert.deepEqual(race.map(x=>x.length).sort(),[0,1]);visible=await read();assert.equal(visible.length,1);pub=visible[0].id;
 // Deterministic race: owner acquires parent lock first, then review starts.
 const raceDraft=await create();let raceSub=await submit(raceDraft);await decide(reviewer,raceSub,'approved');
 const racePub=(await read()).find(p=>p.name==='تجربة' && p.id!==pub).id;raceSub=await submit(raceDraft);
 await r1.query('begin');await r1.query('set local role authenticated');await r1.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:owner})]);
 await r1.query('select id from app_private.place_drafts where id=$1 for update',[raceDraft]);
 const awaiting=decide(reviewer,raceSub,'approved','',r2).then(()=>({ok:true}),error=>({ok:false,error}));let waiting=false;const deadline=Date.now()+5000;
 while(Date.now()<deadline){const state=await db.query('select wait_event_type from pg_stat_activity where pid=$1',[r2.processID]);if(state.rows[0]?.wait_event_type==='Lock'){waiting=true;break}await new Promise(r=>setTimeout(r,20))}
 assert.equal(waiting,true,'reviewer waits for owner lock');assert.equal((await r1.query('select public.journey_unpublish($1) ok',[racePub])).rows[0].ok,true);await r1.query('commit');
 const result=await awaiting;assert.equal(result.ok,false);assert.equal(result.error.code,'P0001');assert.equal(result.error.message,'Submission withdrawn');
 assert.equal((await read()).some(p=>p.id===racePub),false);await decide(reviewer,raceSub,'rejected','إلغاء');
 // Delete wins a race with approval: the pending decision cannot publish.
 const deletingDraft=await create();const deletingSub=await submit(deletingDraft);
 await r1.query('begin');await r1.query('set local role authenticated');await r1.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:owner})]);
 assert.equal((await r1.query('select public.journey_draft_delete($1) ok',[deletingDraft])).rows[0].ok,true);
 const pendingApproval=decide(reviewer,deletingSub,'approved','',r2).then(()=>({ok:true}),error=>({ok:false,error}));waiting=false;const deleteDeadline=Date.now()+5000;
 while(Date.now()<deleteDeadline){const state=await db.query('select wait_event_type from pg_stat_activity where pid=$1',[r2.processID]);if(state.rows[0]?.wait_event_type==='Lock'){waiting=true;break}await new Promise(r=>setTimeout(r,20))}
 assert.equal(waiting,true,'reviewer waits for deleting owner');await r1.query('commit');const deleteRace=await pendingApproval;assert.equal(deleteRace.ok,false);assert.equal(deleteRace.error.code,'42501');
 // Soft delete hides owned place, keeps audit history and denies further action.
 const stillPending=await submit(draft);assert.equal((await call(owner,'select public.journey_draft_delete($1) ok',[draft]))[0].ok,true);
 assert.equal((await call(owner,'select public.journey_draft_delete($1) ok',[draft]))[0].ok,false);assert.equal((await read()).length,0);
 assert.equal((await call(owner,'select * from public.journey_draft_list()')).some(d=>d.id===draft),false);assert.equal((await call(other,'select * from public.journey_draft_list()'))[0].id,otherDraft);
 assert.equal((await call(owner,'select * from public.journey_submission_list()')).some(s=>s.draft_id===draft),false);assert.equal((await call(reviewer,'select * from public.journey_review_queue()')).length,0);
 assert.equal((await decide(reviewer,stillPending,'approved')).length,0);await assert.rejects(call(owner,'select * from public.journey_submission_create($1)',[draft]),e=>e.code==='42501');
 assert.equal((await db.query('select count(*)::int n from app_private.place_drafts where id=$1 and deleted_at is not null',[draft])).rows[0].n,1);
 assert.ok((await db.query('select count(*)::int n from app_private.place_submissions where draft_id=$1',[draft])).rows[0].n>0);
 await assert.rejects(call(owner,'delete from app_private.place_drafts where id=$1',[otherDraft]),e=>e.code==='42501');
 await assert.rejects(as(db,'anon',null,'select public.journey_draft_delete($1)',[otherDraft]),e=>e.code==='42501');
 console.log('Local stage-one owner controls: isolation, soft delete, stale approval, rejection, re-submission and competing reviewers passed; simulated claims only.');
 }finally{for(const c of connections)await c.end().catch(()=>{});if(server&&server.exitCode===null){server.kill('SIGTERM');await new Promise(r=>server.once('exit',r))}fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
