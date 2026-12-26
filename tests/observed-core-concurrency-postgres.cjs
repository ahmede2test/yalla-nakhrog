'use strict';
// Disposable local PostgreSQL with reconstructed schema and simulated JWT.
// No Supabase, real GoTrue, real provider sessions or customer data.
const {spawn,execFileSync}=require('node:child_process'),{Client}=require('pg');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {exerciseCsvSqlGuard}=require('./csv-sql-guard-corpus.cjs');
(async()=>{const native=process.env.PG_NATIVE_DIR;if(!native)throw Error('PG_NATIVE_DIR is required');
 const bin=path.resolve(native,'bin'),lib=path.resolve(native,'lib'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'yn-observed-pg-')),data=path.join(dir,'data'),env={...process.env,LD_LIBRARY_PATH:[lib,process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')};fs.chmodSync(dir,0o700);let server;const clients=[];
 try{
  execFileSync(path.join(bin,'initdb'),['-D',data,'-U','postgres','--no-locale','--encoding=UTF8','--auth=trust'],{env,stdio:'pipe'});
  const holder=net.createServer();await new Promise(r=>holder.listen(0,'127.0.0.1',r));const port=holder.address().port;await new Promise(r=>holder.close(r));
  server=spawn(path.join(bin,'postgres'),['-D',data,'-k',dir,'-p',String(port),'-c','listen_addresses=','-c','fsync=off'],{env,stdio:['ignore','ignore','pipe']});let logs='';server.stderr.on('data',x=>logs+=x);
  await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(Error('Postgres startup timeout '+logs)),15000);server.stderr.on('data',()=>{if(logs.includes('database system is ready to accept connections')){clearTimeout(t);ok()}});server.once('exit',code=>{clearTimeout(t);fail(Error('postgres exited '+code+' '+logs))})});
  async function connect(){const c=new Client({host:dir,port,user:'postgres',database:'postgres',statement_timeout:10000});await c.connect();clients.push(c);return c}
  const db=await connect(),a=await connect(),b=await connect();
  for(const f of ['auth-fixture.sql','workflow-fixture.sql','workflow-rpc-experiment.sql','workflow-csv-experiment.sql','password-finalize-experiment.sql'])await db.query(fs.readFileSync('experiments/production-observed-core/'+f,'utf8'));
  await exerciseCsvSqlGuard(value=>db.query('select app.experimental_validate_csv_row($1::jsonb)',[JSON.stringify(value)]));
  // Known mismatch: with this fixture's C locale, a Japanese-only name is
  // valid in JavaScript but conservatively rejected by the SQL letter check.
  const {previewCsv}=require('../src/lib/server/csv-review-preview.cjs');
  const japanese=previewCsv(Buffer.from('name,category,address,phone,hours,description\n東京,cafe,,,,\n'))[0];
  assert.deepEqual(japanese.errors,[]);
  await assert.rejects(db.query('select app.experimental_validate_csv_row($1::jsonb)',[JSON.stringify(japanese.value)]),e=>e.code==='22023');

  async function blocked(c){const pid=c.processID;for(let n=0;n<100;n++){const r=await db.query('select cardinality(pg_blocking_pids($1)) > 0 as blocked',[pid]);if(r.rows[0].blocked)return;await new Promise(r=>setTimeout(r,20))}throw Error('expected transaction was not blocked')}
  async function assume(c,uid,sid,aal){await c.query('set local role authenticated');await c.query("select set_config('fixture.sub',$1,true),set_config('fixture.claims',$2,true)",[uid,JSON.stringify({sub:uid,session_id:sid,aal})])}
  const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',admin='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',ownerSession='11111111-1111-4111-8111-111111111111',adminSession='22222222-2222-4222-8222-222222222222';
  await db.query('insert into auth.users(id,encrypted_password) values($1,$3),($2,$3)',[owner,admin,'fixture-start']);
  await db.query("update app.accounts set must_change=false,pw_changed_at=now()-interval '1 minute' where user_id in ($1,$2)",[owner,admin]);await db.query("update app.accounts set role='admin' where user_id=$1",[admin]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$2),($3,$4)',[ownerSession,owner,adminSession,admin]);
  await db.query('begin');await assume(db,owner,ownerSession,'aal1');const [{id:place}]=(await db.query("select public.experimental_place_save(null,'مكان تجريبي','cafe','','','','') as id")).rows;const [{id:submission}]=(await db.query('select public.experimental_place_submit($1) as id',[place])).rows;await db.query('commit');
  // Review locks the parent first; deletion waits until approval commits, then
  // removes the publication while preserving the already-reviewed submission.
  await a.query('begin');await assume(a,admin,adminSession,'aal2');await a.query("select public.experimental_review($1,'approved','')",[submission]);
  await b.query('begin');await assume(b,owner,ownerSession,'aal1');const deleting=b.query('select public.experimental_place_delete($1)',[place]);await blocked(b);await a.query('commit');await deleting;await b.query('commit');
  const [{is_deleted,is_published}]=(await db.query('select deleted_at is not null as is_deleted,published is not null as is_published from app.places where id=$1',[place])).rows;assert.equal(is_deleted,true);assert.equal(is_published,false);
  assert.equal((await db.query("select status from app.submissions where id=$1",[submission])).rows[0].status,'approved');
  // Finalization locks the user row: a later reset waits, then re-locks the
  // account and deletes its fresh session after the finalizer commits.
  await db.query("update auth.users set encrypted_password='fixture-change-1' where id=$1",[owner]);
  let started=(await db.query('select clock_timestamp()::text as t')).rows[0].t,session='33333333-3333-4333-8333-333333333333';await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,owner]);
  await a.query('begin');assert.equal((await a.query('select app.experimental_finalize_password($1,$2,$3::timestamptz,1) as ok',[owner,session,started])).rows[0].ok,true);
  await b.query('begin');const reset=b.query("update auth.users set encrypted_password='fixture-reset-2' where id=$1",[owner]);await blocked(b);await a.query('commit');await reset;await b.query('commit');
  assert.deepEqual((await db.query('select must_change,pw_version from app.accounts where user_id=$1',[owner])).rows[0],{must_change:true,pw_version:2});assert.equal((await db.query('select count(*)::int as n from auth.sessions where user_id=$1',[owner])).rows[0].n,0);
  // Inverse ordering: an overlapping reset wins; stale finalize must return false.
  started=(await db.query('select clock_timestamp()::text as t')).rows[0].t;session='44444444-4444-4444-8444-444444444444';await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,owner]);
  await b.query('begin');await b.query("update auth.users set encrypted_password='fixture-reset-3' where id=$1",[owner]);
  await a.query('begin');const finishing=a.query('select app.experimental_finalize_password($1,$2,$3::timestamptz,2) as ok',[owner,session,started]);await blocked(a);await b.query('commit');assert.equal((await finishing).rows[0].ok,false);await a.query('commit');
  assert.deepEqual((await db.query('select must_change,pw_version from app.accounts where user_id=$1',[owner])).rows[0],{must_change:true,pw_version:3});
  // Two identical retries overlap: only one batch writes rows and audit.
  const batch='55555555-5555-4555-8555-555555555555',rows=[{name:'مكان استيراد تجريبي',category:'cafe',address:'',phone:'',hours:'',description:''}];
  await a.query('begin');await assume(a,admin,adminSession,'aal2');
  assert.equal((await a.query('select public.experimental_csv_import($1,$2,$3::jsonb) as n',[batch,owner,JSON.stringify(rows)])).rows[0].n,1);
  await b.query('begin');await assume(b,admin,adminSession,'aal2');
  const retry=b.query('select public.experimental_csv_import($1,$2,$3::jsonb) as n',[batch,owner,JSON.stringify(rows)]);await blocked(b);await a.query('commit');assert.equal((await retry).rows[0].n,1);await b.query('commit');
  assert.equal((await db.query("select count(*)::int n from app.places where name='مكان استيراد تجريبي'")).rows[0].n,1);
  assert.equal((await db.query("select count(*)::int n from app.audit where action='csv_import' and target=$1",[batch])).rows[0].n,1);
  // Same batch ID with a different payload is a conflict, not a silent retry.
  const conflictBatch='66666666-6666-4666-8666-666666666666';
  await a.query('begin');await assume(a,admin,adminSession,'aal2');await a.query('select public.experimental_csv_import($1,$2,$3::jsonb)',[conflictBatch,owner,JSON.stringify(rows)]);
  await b.query('begin');await assume(b,admin,adminSession,'aal2');const conflict=b.query('select public.experimental_csv_import($1,$2,$3::jsonb)',[conflictBatch,owner,JSON.stringify([{...rows[0],name:'اسم مختلف'}])]);
  await blocked(b);await a.query('commit');await assert.rejects(conflict,e=>e.code==='23505');await b.query('rollback');
  assert.equal((await db.query("select count(*)::int n from app.places where name='اسم مختلف'")).rows[0].n,0);
  // If the first transaction rolls back, its waiting retry performs the import.
  const rollbackBatch='77777777-7777-4777-8777-777777777777',rollbackRows=[{...rows[0],name:'استيراد بعد التراجع'}];
  await a.query('begin');await assume(a,admin,adminSession,'aal2');await a.query('select public.experimental_csv_import($1,$2,$3::jsonb)',[rollbackBatch,owner,JSON.stringify(rollbackRows)]);
  await b.query('begin');await assume(b,admin,adminSession,'aal2');const retryAfterRollback=b.query('select public.experimental_csv_import($1,$2,$3::jsonb) as n',[rollbackBatch,owner,JSON.stringify(rollbackRows)]);
  await blocked(b);await a.query('rollback');assert.equal((await retryAfterRollback).rows[0].n,1);await b.query('commit');
  assert.equal((await db.query("select count(*)::int n from app.places where name='استيراد بعد التراجع'")).rows[0].n,1);
  assert.equal((await db.query("select count(*)::int n from app.audit where action='csv_import' and target=$1",[rollbackBatch])).rows[0].n,1);
  console.log('Isolated PostgreSQL fixture passed: CSV input guard corpus, known C-locale mismatch, approval/delete, reset/finalize, CSV retries and conflict. Simulated Auth only.');
 }finally{for(const c of clients)await c.end().catch(()=>{});if(server){server.kill('SIGTERM');await Promise.race([new Promise(r=>server.once('exit',r)),new Promise(r=>setTimeout(r,3000))])}fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
