'use strict';
// Disposable PGlite, reconstructed schema and fake claims; no real Supabase.
const {PGlite}=require('@electric-sql/pglite');const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 for(const f of ['auth-fixture.sql','workflow-fixture.sql','workflow-rpc-experiment.sql'])await db.exec(fs.readFileSync('experiments/production-observed-core/'+f,'utf8'));
 const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',admin='cccccccc-cccc-4ccc-cccc-cccccccccccc';
 const sessions={ [owner]:'11111111-1111-4111-8111-111111111111',[other]:'22222222-2222-4222-8222-222222222222',[admin]:'33333333-3333-4333-8333-333333333333' };
 for(const id of [owner,other,admin]){await db.query('insert into auth.users(id) values($1)',[id]);await db.query('update app.accounts set must_change=false,pw_changed_at=now()-interval \'1 hour\' where user_id=$1',[id]);await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sessions[id],id]);}
 await db.query("update app.accounts set role='admin' where user_id=$1",[admin]);
 async function run(role,id,aal,sql,args=[]){await db.exec('begin');try{await db.exec('set local role '+role);await db.query("select set_config('fixture.sub',$1,true),set_config('fixture.claims',$2,true)",[id||'',JSON.stringify({sub:id,session_id:sessions[id],aal})]);const result=await db.query(sql,args);await db.exec('commit');return result.rows}catch(e){await db.exec('rollback');throw e}}
 const own=(sql,args)=>run('authenticated',owner,'aal1',sql,args),mod=(sql,args)=>run('authenticated',admin,'aal2',sql,args),pub=()=>run('anon',null,null,'select * from public.experimental_places()');
 const save=(id,name)=>own('select public.experimental_place_save($1,$2,$3,$4,$5,$6,$7) as id',[id,name,'cafe','عنوان','01000000000','كل يوم','وصف']);
 await assert.rejects(run('anon',null,null,'select * from app.places'),e=>e.code==='42501');
 await assert.rejects(run('anon',null,null,'select public.experimental_place_submit($1)',[owner]),e=>e.code==='42501');
 await assert.rejects(save(null,''),e=>e.code==='22023');
 const [{id:place}]=await save(null,'اسم أول');
 await assert.rejects(run('authenticated',other,'aal1','select public.experimental_place_save($1,$2,$3,$4,$5,$6,$7)',[place,'آخر','cafe','','','','']),e=>e.code==='42501');
 const [{id:first}]=await own('select public.experimental_place_submit($1) as id',[place]);
 await assert.rejects(own('select public.experimental_place_submit($1)',[place]),e=>e.code==='23505');
 await assert.rejects(own('select public.experimental_place_delete($1)',[place]),e=>e.code==='P0001');
 await save(place,'اسم معدل');
 assert.equal((await pub()).length,0);
 await assert.rejects(run('authenticated',admin,'aal1','select public.experimental_review($1,$2,$3)',[first,'approved','']),e=>e.code==='42501');
 await assert.rejects(own('select public.experimental_review($1,$2,$3)',[first,'approved','']),e=>e.code==='42501');
 await assert.rejects(mod('select public.experimental_review($1,$2,$3)',[first,'rejected',' ']),e=>e.code==='22023');
 await db.query("update app.accounts set role='admin' where user_id=$1",[owner]);
 await assert.rejects(run('authenticated',owner,'aal2','select public.experimental_review($1,$2,$3)',[first,'approved','']),e=>e.code==='42501');
 await db.query("update app.accounts set role='owner' where user_id=$1",[owner]);
 // Simulate audit failure: review and publication must roll back together.
 await db.exec("create function app.fixture_audit_failure() returns trigger language plpgsql as $$begin raise exception 'fixture error'; end$$; create trigger fixture_audit_failure before insert on app.audit for each row execute function app.fixture_audit_failure()");
 await assert.rejects(mod('select public.experimental_review($1,$2,$3)',[first,'approved','']));
 assert.equal((await db.query('select status from app.submissions where id=$1',[first])).rows[0].status,'pending');
 assert.equal((await pub()).length,0);
 await db.exec('drop trigger fixture_audit_failure on app.audit');
 await mod('select public.experimental_review($1,$2,$3)',[first,'approved','']);
 assert.equal((await pub())[0].name,'اسم أول');
 assert.deepEqual(Object.keys((await pub())[0]).sort(),['address','category','description','hours','id','name','phone']);
 const [{id:second}]=await own('select public.experimental_place_submit($1) as id',[place]);
 await mod('select public.experimental_review($1,$2,$3)',[second,'rejected','تعديل']);
 assert.equal((await pub())[0].name,'اسم أول');
 const [{id:third}]=await own('select public.experimental_place_submit($1) as id',[place]);
 await mod('select public.experimental_review($1,$2,$3)',[third,'approved','']);
 assert.equal((await pub())[0].name,'اسم معدل');
 await assert.rejects(run('authenticated',other,'aal1','select public.experimental_place_delete($1)',[place]),e=>e.code==='42501');
 await own('select public.experimental_place_delete($1)',[place]);
 assert.equal((await pub()).length,0);
 assert.equal((await db.query('select count(*)::int as n from app.submissions where place_id=$1',[place])).rows[0].n,3);
 assert.equal((await db.query("select count(*)::int as n from app.audit where target=$1 and action='place_deleted'",[place])).rows[0].n,1);
 await assert.rejects(own('select public.experimental_place_submit($1)',[place]),e=>e.code==='42501');
 await db.query('update app.accounts set must_change=true where user_id=$1',[owner]);
 await assert.rejects(save(null,'مغلق'),e=>e.code==='42501');
 console.log('Observed-schema local workflow experiment: draft, isolated owner, snapshots, simulated gate/AAL2, review, publication, soft deletion and audit passed. Not Supabase.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
