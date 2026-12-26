'use strict';
// Disposable PGlite metadata fixture only; no network or real project.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid);
 create schema supabase_migrations;create table supabase_migrations.schema_migrations(version text,name text,statements text[]);
 create schema app;create table app.accounts(id uuid primary key);alter table app.accounts enable row level security;
 create function app.fixture_trigger() returns trigger language plpgsql security definer set search_path='' as $$begin return new; end$$;
 revoke all on function app.fixture_trigger() from public;create trigger fixture_on_user after insert on auth.users for each row execute function app.fixture_trigger();
 insert into supabase_migrations.schema_migrations values ('1','fixture',array['select 1']);`);
 const sql=fs.readFileSync('scripts/inspect-production-readonly.sql','utf8');const results=await db.exec(sql);
 assert.equal(results[1].rows[0].name,'fixture');assert.equal(Number(results[2].rows[0].auth_user_count),0);
 const table=results[3].rows.find(row=>row.schema_name==='app'&&row.object_name==='accounts');assert.equal(table.rls_enabled,true);assert.equal(Number(table.policy_count),0);
 const fn=results[4].rows.find(row=>row.function_name==='fixture_trigger');assert.equal(fn.security_definer,true);assert.equal(fn.anon_execute,false);assert.equal(results[5].rows[0].trigger_name,'fixture_on_user');
 await assert.rejects(db.exec(sql.replace('commit;',"insert into app.accounts values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'); commit;")),e=>e.code==='25006');await db.exec('rollback');
 assert.equal(Number((await db.query('select count(*) as count from app.accounts')).rows[0].count),0);
 console.log('Offline production inventory fixture: migration, RLS, function, trigger and read-only transaction checks passed. No live database.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
