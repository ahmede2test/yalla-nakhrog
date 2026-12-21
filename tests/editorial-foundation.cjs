// Isolated local database simulation, not a Supabase security test.
const {PGlite}=require('@electric-sql/pglite');const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec('create role anon; create role authenticated; create schema app_private; revoke all on schema app_private from public, anon, authenticated');
 await db.exec(fs.readFileSync('supabase/migrations/20261221145517_editorial_candidates.sql','utf8'));
 const r=await db.query("select relrowsecurity,relforcerowsecurity from pg_class where oid='app_private.editorial_place_candidates'::regclass");assert.deepEqual(r.rows[0],{relrowsecurity:true,relforcerowsecurity:true});
 for(const role of ['anon','authenticated']){const p=await db.query(`select has_table_privilege('${role}','app_private.editorial_place_candidates','SELECT') as read,has_table_privilege('${role}','app_private.editorial_place_candidates','INSERT') as insert,has_table_privilege('${role}','app_private.editorial_place_candidates','UPDATE') as update,has_table_privilege('${role}','app_private.editorial_place_candidates','DELETE') as delete`);assert.deepEqual(p.rows[0],{read:false,insert:false,update:false,delete:false})}
 const row=await db.query("insert into app_private.editorial_place_candidates(name,category,address) values ('مكان وهمي','cafe','عنوان وهمي') returning status");assert.equal(row.rows[0].status,'draft');
 for(const q of ["insert into app_private.editorial_place_candidates(name,category,status) values ('وهمي','cafe','published')","insert into app_private.editorial_place_candidates(name,category) values ('وهمي','other')","insert into app_private.editorial_place_candidates(name,category) values ('   ','cafe')","update app_private.editorial_place_candidates set status='approved'"]){await assert.rejects(db.exec(q))}
 assert.equal((await db.query('select count(*)::int as n from app_private.editorial_place_candidates')).rows[0].n,1);
 console.log('editorial foundation: draft-only, no client grants, constrained inputs passed (local simulation)');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
