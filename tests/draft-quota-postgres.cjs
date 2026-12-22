// Local, disposable PostgreSQL only. Never accepts a database URL or connects to Supabase.
// Point PG_NATIVE_DIR to the native directory from @embedded-postgres/linux-x64.
const {spawn,execFileSync}=require('node:child_process');
const {Client}=require('pg');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const net=require('node:net');
(async()=>{const native=process.env.PG_NATIVE_DIR;if(!native)throw Error('Set PG_NATIVE_DIR to an installed local PostgreSQL native directory');
 const bin=path.resolve(native,'bin'),lib=path.resolve(native,'lib'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'yn-quota-pg-')),data=path.join(dir,'data');fs.chmodSync(dir,0o700);
 const env={...process.env,LD_LIBRARY_PATH:[lib,process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')};let server,admin;const clients=[];
 try{
  execFileSync(path.join(bin,'initdb'),['-D',data,'-U','postgres','--no-locale','--encoding=UTF8','--auth=trust'],{env,stdio:'pipe'});
  const holder=net.createServer();await new Promise(r=>holder.listen(0,'127.0.0.1',r));const port=holder.address().port;await new Promise(r=>holder.close(r));
  server=spawn(path.join(bin,'postgres'),['-D',data,'-k',dir,'-p',String(port),'-c','listen_addresses=','-c','max_connections=50','-c','fsync=off'],{env,stdio:['ignore','ignore','pipe']});let errors='';server.stderr.on('data',x=>errors+=x);
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('PostgreSQL startup timeout: '+errors)),15000);server.stderr.on('data',()=>{if(errors.includes('database system is ready to accept connections')){clearTimeout(timeout);resolve()}});server.once('exit',code=>{clearTimeout(timeout);reject(Error(`PostgreSQL exited ${code}: ${errors}`))})});
  async function connect(){const c=new Client({host:dir,port,user:'postgres',database:'postgres',statement_timeout:15000});await c.connect();clients.push(c);return c}admin=await connect();
  await admin.query(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  for(const f of ['20261221142859_closed_place_drafts.sql','20261221142907_private_draft_access.sql'])await admin.query(fs.readFileSync(path.join('supabase/migrations',f),'utf8'));
  const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';await admin.query('insert into auth.users values($1),($2)',[owner,other]);
  async function create(c,user){await c.query('begin');try{await c.query('set local role authenticated');await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:user,role:'authenticated'})]);const row=await c.query("insert into app_private.place_drafts(owner_id,name,category) values($1,'fixture','cafe') returning id",[user]);await c.query('commit');return row.rows[0].id}catch(e){await c.query('rollback');throw e}}
  for(let n=0;n<8;n++)await create(admin,owner);
  // A writer already in flight must finish before reconciliation snapshots the counts.
  const writer=await connect(),observer=await connect();await writer.query('begin');await writer.query('set local role authenticated');await writer.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:owner})]);await writer.query("insert into app_private.place_drafts(owner_id,name,category) values($1,'in-flight fixture','cafe')",[owner]);
  const migration=admin.query(fs.readFileSync('experiments/public-signup/draft-quota.sql','utf8'));let blocked=false;const until=Date.now()+5000;
  while(Date.now()<until){const info=await observer.query("select wait_event_type from pg_stat_activity where pid=$1",[admin.processID]);if(info.rows[0]?.wait_event_type==='Lock'){blocked=true;break}await new Promise(r=>setTimeout(r,20))}
  assert.equal(blocked,true,'reconciliation waits for active writer');await writer.query('commit');await migration;assert.equal((await admin.query('select draft_count from app_private.owner_draft_quota where owner_id=$1',[owner])).rows[0].draft_count,9);
  const pool=await Promise.all(Array.from({length:20},()=>connect()));
  const results=await Promise.allSettled(pool.map(c=>create(c,owner)));assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected'&&r.reason.code==='P0001'&&r.reason.constraint==='owner_draft_quota').length,19);
  async function counts(user){return (await admin.query('select (select count(*)::int from app_private.place_drafts where owner_id=$1) as drafts,(select draft_count from app_private.owner_draft_quota where owner_id=$1) as quota',[user])).rows[0]}
  assert.deepEqual(await counts(owner),{drafts:10,quota:10});
  // A failed transaction must release its slot; another owner remains independent.
  const initial=(await admin.query('select id from app_private.place_drafts where owner_id=$1 limit 1',[owner])).rows[0].id;
  await admin.query('begin');await admin.query('set local role authenticated');await admin.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:owner})]);await admin.query('delete from app_private.place_drafts where id=$1',[initial]);await admin.query('rollback');assert.deepEqual(await counts(owner),{drafts:10,quota:10});
  await create(admin,other);assert.deepEqual(await counts(other),{drafts:1,quota:1});
  await admin.query('begin');await admin.query('set local role authenticated');await admin.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:owner})]);await admin.query('delete from app_private.place_drafts where id=$1',[initial]);await admin.query('commit');
  const retry=await Promise.allSettled(pool.map(c=>create(c,owner)));assert.equal(retry.filter(r=>r.status==='fulfilled').length,1);assert.equal(retry.filter(r=>r.status==='rejected'&&r.reason.constraint==='owner_draft_quota').length,19);assert.deepEqual(await counts(owner),{drafts:10,quota:10});
  console.log('PostgreSQL concurrent fixture: migration waits for an active writer; 20 competing inserts twice admit one, counters stay consistent, rollback and per-owner isolation passed. No remote database used.');
 }finally{for(const c of clients)await c.end().catch(()=>{});if(server&&server.exitCode===null){server.kill('SIGTERM');await new Promise(r=>server.once('exit',r))}fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
