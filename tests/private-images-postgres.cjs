// Disposable local PostgreSQL only; simulated identities and synthetic bytes.
// Never accepts a remote database URL or connects to Supabase.
const {spawn,execFileSync}=require('node:child_process');
const {Client}=require('pg'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
(async()=>{
 const native=process.env.PG_NATIVE_DIR;if(!native)throw Error('Set PG_NATIVE_DIR to installed local PostgreSQL native directory');
 const bin=path.resolve(native,'bin'),lib=path.resolve(native,'lib'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'yn-image-pg-')),data=path.join(dir,'data');fs.chmodSync(dir,0o700);
 const env={...process.env,LD_LIBRARY_PATH:[lib,process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')};let server;const clients=[];
 try{
  execFileSync(path.join(bin,'initdb'),['-D',data,'-U','postgres','--no-locale','--encoding=UTF8','--auth=trust'],{env,stdio:'pipe'});
  const holder=net.createServer();await new Promise(r=>holder.listen(0,'127.0.0.1',r));const port=holder.address().port;await new Promise(r=>holder.close(r));
  server=spawn(path.join(bin,'postgres'),['-D',data,'-k',dir,'-p',String(port),'-c','listen_addresses=','-c','max_connections=40','-c','fsync=off'],{env,stdio:['ignore','ignore','pipe']});let log='';server.stderr.on('data',x=>log+=x);
  await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('PostgreSQL startup timeout: '+log)),15000);server.stderr.on('data',()=>{if(log.includes('database system is ready to accept connections')){clearTimeout(t);resolve()}});server.once('exit',code=>{clearTimeout(t);reject(Error(`PostgreSQL exited ${code}: ${log}`))})});
  async function connect(){const c=new Client({host:dir,port,user:'postgres',database:'postgres',statement_timeout:15000});await c.connect();clients.push(c);return c}const db=await connect();
  await db.query(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  for(const f of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql','20261221142926_private_review_workflow.sql','20261221143459_staging_rate_limits.sql','20261222112351_test_draft_address_hours_coordinates.sql','20261222112404_test_private_place_images.sql'])await db.query(fs.readFileSync(path.join('supabase/migrations',f),'utf8'));
  await db.query(fs.readFileSync('experiments/jwt-owner-images/private-images.sql','utf8'));
  const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';await db.query('insert into auth.users values($1),($2)',[owner,other]);
  async function begin(c,user){await c.query('begin');await c.query('set local role authenticated');await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role:'authenticated'})])}
  async function as(c,user,sql,args=[]){await begin(c,user);try{const result=await c.query(sql,args);await c.query('commit');return result.rows}catch(e){await c.query('rollback');throw e}}
  const draft=(await as(db,owner,"insert into app_private.place_drafts(owner_id,name,category) values($1,'fixture','cafe') returning id",[owner]))[0].id;
  // Test the table trigger directly: the RPC's quota lock must not hide a race.
  const insert="insert into app_private.draft_images(owner_id,draft_id,image_data) values($1,$2,$3) returning id",bytes=Buffer.from('synthetic fixture');
  for(let i=0;i<3;i++)await as(db,owner,insert,[owner,draft,bytes]);
  const pool=await Promise.all(Array.from({length:16},()=>connect()));const race=await Promise.allSettled(pool.map(c=>as(c,owner,insert,[owner,draft,bytes])));
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal(race.filter(r=>r.status==='rejected'&&r.reason.code==='23514').length,15);
  assert.equal((await db.query('select count(*)::int n from app_private.draft_images where draft_id=$1',[draft])).rows[0].n,4);
  await assert.rejects(as(db,other,insert,[other,draft,bytes]),e=>e.code==='42501');
  // A snapshot waits for an in-flight image insertion and then copies the committed image.
  const draft2=(await as(db,owner,"insert into app_private.place_drafts(owner_id,name,category) values($1,'snapshot fixture','cafe') returning id",[owner]))[0].id;
  const writer=await connect(),submitter=await connect(),observer=await connect();await begin(writer,owner);await writer.query(insert,[owner,draft2,bytes]);
  const submission=as(submitter,owner,'insert into app_private.place_submissions(owner_id,draft_id) values($1,$2) returning id',[owner,draft2]);
  let blocked=false;const until=Date.now()+5000;while(Date.now()<until){const r=await observer.query('select wait_event_type from pg_stat_activity where pid=$1',[submitter.processID]);if(r.rows[0]?.wait_event_type==='Lock'){blocked=true;break}await new Promise(r=>setTimeout(r,20))}
  assert.equal(blocked,true,'submission must wait for image insert');await writer.query('commit');const id=(await submission)[0].id;
  assert.equal((await db.query('select count(*)::int n from app_private.submission_images where submission_id=$1',[id])).rows[0].n,1);
  // Conversely, an image added after a submission has taken its lock belongs only
  // to the draft and must not mutate that submission's immutable snapshot.
  const draft3=(await as(db,owner,"insert into app_private.place_drafts(owner_id,name,category) values($1,'reverse fixture','cafe') returning id",[owner]))[0].id;
  await begin(submitter,owner);const before=(await submitter.query('insert into app_private.place_submissions(owner_id,draft_id) values($1,$2) returning id',[owner,draft3])).rows[0].id;
  const later=as(writer,owner,insert,[owner,draft3,bytes]);blocked=false;const reverseUntil=Date.now()+5000;
  while(Date.now()<reverseUntil){const r=await observer.query('select wait_event_type from pg_stat_activity where pid=$1',[writer.processID]);if(r.rows[0]?.wait_event_type==='Lock'){blocked=true;break}await new Promise(r=>setTimeout(r,20))}
  assert.equal(blocked,true,'image insert must wait for submission');await submitter.query('commit');await later;
  assert.equal((await db.query('select count(*)::int n from app_private.submission_images where submission_id=$1',[before])).rows[0].n,0);
  assert.equal((await db.query('select count(*)::int n from app_private.draft_images where draft_id=$1',[draft3])).rows[0].n,1);
  await assert.rejects(as(db,owner,'insert into app_private.submission_images(submission_id,image_data) values($1,$2)',[before,bytes]),e=>e.code==='42501');
  // LOCAL-ONLY experiment: no decision path can make an image public.
  await db.query(fs.readFileSync('experiments/image-moderation/private-decisions.sql','utf8'));
  const reviewer2='10000000-0000-4000-8000-000000000003',outsider='10000000-0000-4000-8000-000000000004';
  await db.query('insert into auth.users values($1),($2)',[reviewer2,outsider]);
  await db.query('insert into app_private.reviewers(user_id) values($1),($2),($3)',[owner,other,reviewer2]);
  const image=(await db.query('select id from app_private.submission_images where submission_id=$1',[id])).rows[0].id;
  await assert.rejects(as(db,outsider,'select * from public.journey_review_image_list($1)',[id]),e=>e.code==='42501');
  assert.equal((await as(db,owner,'select * from public.journey_review_image_list($1)',[id])).length,0);
  assert.equal((await as(db,owner,'select public.journey_review_image_decide($1,$2,$3,$4) as ok',[id,image,'approved','']))[0].ok,false);
  const list=await as(db,other,'select * from public.journey_review_image_list($1)',[id]);assert.equal(list.length,1);assert.equal(list[0].decision,null);
  await assert.rejects(as(db,other,'select public.journey_review_image_decide($1,$2,$3,$4)',[id,image,'rejected','  ']),e=>e.code==='22023');
  await assert.rejects(as(db,other,'select * from app_private.submission_image_decisions'),e=>e.code==='42501');
  await assert.rejects(as(db,other,'insert into app_private.submission_image_decisions(image_id,reviewer_id,decision) values($1,$2,$3)',[image,other,'approved']),e=>e.code==='42501');
  const decisions=await Promise.all([as(pool[0],other,'select public.journey_review_image_decide($1,$2,$3,$4) as ok',[id,image,'approved','']),as(pool[1],reviewer2,'select public.journey_review_image_decide($1,$2,$3,$4) as ok',[id,image,'rejected','غير مناسب'])]);
  assert.deepEqual(decisions.map(v=>v[0].ok).sort(),[false,true]);
  assert.equal((await db.query('select count(*)::int n from app_private.submission_image_decisions where image_id=$1',[image])).rows[0].n,1);
  const after=await as(db,other,'select * from public.journey_review_image_list($1)',[id]);assert.ok(['approved','rejected'].includes(after[0].decision));
  assert.equal((await as(db,other,'select public.journey_review_image_decide($1,$2,$3,$4) as ok',[before,image,'approved','']))[0].ok,false);
  await as(db,other,"update app_private.place_submissions set status='approved',reviewer_id=$2,decision_note=null where id=$1",[id,other]);
  assert.equal((await as(db,other,'select * from public.journey_review_image_list($1)',[id])).length,0);
  assert.equal((await as(db,other,'select public.journey_review_image_decide($1,$2,$3,$4) as ok',[id,image,'approved','']))[0].ok,false);
  const draft4=(await as(db,owner,"insert into app_private.place_drafts(owner_id,name,category) values($1,'moderation fixture','cafe') returning id",[owner]))[0].id;
  await as(db,owner,insert,[owner,draft4,bytes]);await as(db,owner,insert,[owner,draft4,bytes]);
  const sub4=(await as(db,owner,'insert into app_private.place_submissions(owner_id,draft_id) values($1,$2) returning id',[owner,draft4]))[0].id;
  const imgs=await as(db,other,'select * from public.journey_review_image_list($1)',[sub4]);assert.equal(imgs.length,2);
  assert.equal((await as(db,other,'select public.journey_review_image_decide($1,$2,$3,$4) as ok',[sub4,imgs[0].image_id,'rejected',' غير مناسبة ']))[0].ok,true);
  const decided=await as(db,other,'select * from public.journey_review_image_list($1)',[sub4]);assert.equal(decided.find(i=>i.image_id===imgs[0].image_id).reason,'غير مناسبة');assert.equal(decided.find(i=>i.image_id===imgs[1].image_id).decision,null);
  // Place decision in progress serializes with a later image decision.
  await begin(submitter,other);await submitter.query("update app_private.place_submissions set status='approved',reviewer_id=$2,decision_note=null where id=$1",[sub4,other]);
  const tooLate=as(writer,reviewer2,'select public.journey_review_image_decide($1,$2,$3,$4) as ok',[sub4,imgs[1].image_id,'approved','']);
  blocked=false;const decisionUntil=Date.now()+5000;while(Date.now()<decisionUntil){const r=await observer.query('select wait_event_type from pg_stat_activity where pid=$1',[writer.processID]);if(r.rows[0]?.wait_event_type==='Lock'){blocked=true;break}await new Promise(r=>setTimeout(r,20))}
  assert.equal(blocked,true,'image decision waits for a place decision');await submitter.query('commit');assert.equal((await tooLate)[0].ok,false);
  assert.equal((await db.query('select count(*)::int n from app_private.submission_image_decisions where image_id=any($1::uuid[])',[imgs.map(i=>i.image_id)])).rows[0].n,1);
  await db.query('begin');await db.query('set local role anon');await assert.rejects(db.query('select * from public.journey_review_image_list($1)',[sub4]),e=>e.code==='42501');await db.query('rollback');
  console.log('Local PostgreSQL: image concurrency, snapshot ordering and individual-review authorization/decision race passed. Simulated claims only; no live service tested.');
 }finally{for(const c of clients)await c.end().catch(()=>{});if(server&&server.exitCode===null){server.kill('SIGTERM');await new Promise(r=>server.once('exit',r))}fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
