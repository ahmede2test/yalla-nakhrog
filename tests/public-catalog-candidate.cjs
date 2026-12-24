'use strict';
// Disposable reconstructed schema; not a test of production Supabase or its grants.
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 for(const file of ['auth-fixture.sql','workflow-fixture.sql','public-catalog-candidate.sql'])await db.exec(fs.readFileSync('experiments/production-observed-core/'+file,'utf8'));
 const owner='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
 await db.query('insert into auth.users(id) values($1)',[owner]);
 const add=async(published,deleted=null)=> (await db.query("insert into app.places(owner_id,name,category,address,phone,hours,description,published,deleted_at) values($1,'draft private','cafe','','private','','',$2,$3) returning id",[owner,published===null?null:JSON.stringify(published),deleted])).rows[0].id;
 const data={name:'مكان معتمد',category:'cafe',address:'شبين',description:'وصف',phone:'private',owner_id:'private',note:'private'};
 const visible=await add(data);await add(null);await add(data,'2026-01-01');await add({...data,name:''});await add({...data,category:'other'});await add({...data,address:null});
 async function read(q='',category='',offset=0,id=null){await db.exec('begin; set local role anon');try{const r=await db.query('select * from public.yn_public_catalog($1,$2,$3,$4)',[q,category,offset,id]);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 assert.deepEqual(await read(),[{id:visible,name:data.name,category:data.category,address:data.address,description:data.description}]);
 assert.equal((await read('شبين')).length,1);assert.equal((await read('%')).length,0);assert.equal((await read('','restaurant')).length,0);assert.equal((await read('','food')).length,1);assert.equal((await read('','',1)).length,0);assert.equal((await read('','',0,owner)).length,0);
 await assert.rejects(read('','',-1),e=>e.code==='22023');await assert.rejects(read('','other'),e=>e.code==='22023');
 await db.exec('begin; set local role anon');await assert.rejects(db.query('select * from app.places'),e=>e.code==='42501');await db.exec('rollback');
 console.log('Public catalog candidate passed against disposable reconstructed schema; no real Supabase tested.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
