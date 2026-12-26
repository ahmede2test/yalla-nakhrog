'use strict';
// Disposable PGlite; identities and JWT claims are simulated, not real Auth.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid(),auth.jwt() to authenticated,anon;
 insert into auth.users values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb');`);
 for(const f of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','014_publication_snapshot.sql','015_soft_delete_publication.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+f,'utf8'));
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
 await db.query('insert into yn_owner_candidate.password_gate(user_id,must_change) values($1,false),($2,false)',[a,b]);await db.query('insert into yn_owner_candidate.reviewers values($1)',[b]);
 const run=async(role,uid,aal,sql,args=[])=>{await db.exec('begin');try{await db.exec('set local role '+role);await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[uid||'',JSON.stringify({sub:uid,aal})]);const result=await db.query(sql,args);await db.exec('commit');return result.rows}catch(e){await db.exec('rollback');throw e}};
 const owner=(sql,args)=>run('authenticated',a,'aal1',sql,args),review=(sql,args)=>run('authenticated',b,'aal2',sql,args),publicRead=()=>run('anon',null,null,'select draft_id,name,description from yn_owner_candidate.publications');
 assert.equal((await db.query("select pg_has_role('authenticated','yn_candidate_publisher','MEMBER') as member")).rows[0].member,false);
 await assert.rejects(run('authenticated',a,'aal1','select * from yn_owner_candidate.deletion_audit'),e=>e.code==='42501');
 const [{id:draft}]=await owner("insert into yn_owner_candidate.drafts(name,category,description) values('اسم أول','cafe','وصف أول') returning id");
 const [{id:first}]=await owner('insert into yn_owner_candidate.submissions(draft_id) values($1) returning id',[draft]);
 assert.equal((await publicRead()).length,0);
 await owner("update yn_owner_candidate.drafts set name='مسودة معدلة' where id=$1",[draft]);
 assert.equal((await run('authenticated',b,'aal1',"update yn_owner_candidate.submissions set status='approved' where id=$1 returning id",[first])).length,0);
 assert.equal((await publicRead()).length,0);
 // A publication failure must also roll back the review decision.
 await db.exec('revoke insert on yn_owner_candidate.publications from yn_candidate_publisher');
 await assert.rejects(review("update yn_owner_candidate.submissions set status='approved' where id=$1",[first]),e=>e.code==='42501');
 assert.equal((await owner('select status from yn_owner_candidate.submissions where id=$1',[first]))[0].status,'pending');
 assert.equal((await publicRead()).length,0);
 await db.exec('grant insert on yn_owner_candidate.publications to yn_candidate_publisher');
 await review("update yn_owner_candidate.submissions set status='approved' where id=$1",[first]);
 assert.deepEqual((await publicRead()).map(x=>x.name),['اسم أول']);
 await assert.rejects(owner("update yn_owner_candidate.publications set name='تزوير'"),e=>e.code==='42501');
 await assert.rejects(run('anon',null,null,'select submission_id from yn_owner_candidate.publications'),e=>e.code==='42501');
 const [{id:second}]=await owner('insert into yn_owner_candidate.submissions(draft_id) values($1) returning id',[draft]);
 await review("update yn_owner_candidate.submissions set status='rejected',decision_note='تعديل' where id=$1",[second]);
 assert.deepEqual((await publicRead()).map(x=>x.name),['اسم أول']);
 const [{id:third}]=await owner('insert into yn_owner_candidate.submissions(draft_id) values($1) returning id',[draft]);
 await db.exec('begin');await db.exec('set local role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[b,JSON.stringify({sub:b,aal:'aal2'})]);await db.query("update yn_owner_candidate.submissions set status='approved' where id=$1",[third]);await db.exec('rollback');
 assert.deepEqual((await publicRead()).map(x=>x.name),['اسم أول']);
 await review("update yn_owner_candidate.submissions set status='approved' where id=$1",[third]);
 assert.deepEqual((await publicRead()).map(x=>x.name),['مسودة معدلة']);

 // Pending reviews cannot be deleted; neither another owner nor anonymous can delete.
 const [{id:fourth}]=await owner('insert into yn_owner_candidate.submissions(draft_id) values($1) returning id',[draft]);
 await assert.rejects(owner('select yn_owner_candidate.delete_own_draft($1)',[draft]),e=>e.code==='P0001');
 await assert.rejects(review('select yn_owner_candidate.delete_own_draft($1)',[draft]),e=>e.code==='42501');
 await assert.rejects(run('anon',null,null,'select yn_owner_candidate.delete_own_draft($1)',[draft]),e=>e.code==='42501');
 assert.equal((await publicRead()).length,1);
 await review("update yn_owner_candidate.submissions set status='rejected',decision_note='راجع البيانات' where id=$1",[fourth]);
 await db.query('update yn_owner_candidate.password_gate set must_change=true where user_id=$1',[a]);
 await assert.rejects(owner('select yn_owner_candidate.delete_own_draft($1)',[draft]),e=>e.code==='42501');
 await db.query('update yn_owner_candidate.password_gate set must_change=false where user_id=$1',[a]);
 // A failed unpublication must roll back the deletion as well.
 await db.exec('revoke delete on yn_owner_candidate.publications from yn_candidate_publisher');
 await assert.rejects(owner('select yn_owner_candidate.delete_own_draft($1)',[draft]),e=>e.code==='42501');
 assert.equal((await publicRead()).length,1);
 assert.equal((await db.query('select count(*)::int as n from yn_owner_candidate.deletion_audit')).rows[0].n,0);
 await db.exec('grant delete on yn_owner_candidate.publications to yn_candidate_publisher');
 await owner('select yn_owner_candidate.delete_own_draft($1)',[draft]);
 assert.equal((await publicRead()).length,0);
 assert.equal((await db.query('select count(*)::int as n from yn_owner_candidate.deletion_audit where draft_id=$1 and actor_id=$2',[draft,a])).rows[0].n,1);
 assert.equal((await db.query('select count(*)::int as n from yn_owner_candidate.submissions where draft_id=$1',[draft])).rows[0].n,4);
 await assert.rejects(owner('select yn_owner_candidate.delete_own_draft($1)',[draft]),e=>e.code==='42501');
 // Independently simulate a pending request followed by privileged deletion;
 // the review trigger must refuse approval instead of republishing it.
 const [{id:otherDraft}]=await owner("insert into yn_owner_candidate.drafts(name,category) values('مسودة أخرى','cafe') returning id");
 const [{id:pending}]=await owner('insert into yn_owner_candidate.submissions(draft_id) values($1) returning id',[otherDraft]);
 await db.query('update yn_owner_candidate.drafts set deleted_at=now() where id=$1',[otherDraft]);
 await assert.rejects(review("update yn_owner_candidate.submissions set status='approved' where id=$1",[pending]),e=>e.code==='P0001');
 assert.equal((await db.query('select status from yn_owner_candidate.submissions where id=$1',[pending])).rows[0].status,'pending');
 assert.equal((await publicRead()).length,0);
 console.log('Local publication and soft delete candidate passed; simulated identity, no real provider or concurrency test.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
