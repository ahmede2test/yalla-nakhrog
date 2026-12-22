// Local simulation only. The fixture has no real account data.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create schema yn_test;create table yn_test.accounts(user_id uuid primary key);create table yn_test.demo_places(id integer primary key);create function yn_test.mark_account() returns trigger language plpgsql as $$begin insert into yn_test.accounts values(new.id);return new;end$$;create trigger yn_test_account after insert on auth.users for each row execute function yn_test.mark_account();create function yn_test.remove_all() returns void language plpgsql as $$begin delete from yn_test.demo_places;end$$;create function yn_test.remove_all_without_demo() returns void language plpgsql as $$begin delete from yn_test.accounts;end$$;create function yn_test.remove_db_data() returns void language plpgsql as $$begin delete from auth.users;end$$;insert into auth.users values('10000000-0000-4000-8000-000000000001');insert into yn_test.demo_places values(1);`);
 await db.exec(fs.readFileSync('supabase/migrations/20261222125540_disable_test_cleanup_for_shared_project.sql','utf8'));
 await db.query("insert into auth.users values('10000000-0000-4000-8000-000000000002')");
 assert.equal((await db.query('select count(*)::int n from auth.users')).rows[0].n,2);assert.equal((await db.query('select count(*)::int n from yn_test.accounts')).rows[0].n,1);
 for(const name of ['remove_all','remove_all_without_demo','remove_db_data'])await assert.rejects(db.query(`select yn_test.${name}()`),e=>e.code==='55000');
 assert.equal((await db.query('select count(*)::int n from yn_test.demo_places')).rows[0].n,1);assert.equal((await db.query('select count(*)::int n from auth.users')).rows[0].n,2);
 for(const name of ['remove_all','remove_all_without_demo','remove_db_data'])assert.equal((await db.query("select has_function_privilege('authenticated',$1,'execute') as allowed",[`yn_test.${name}()`])).rows[0].allowed,false);
 console.log('Shared project safety: old marks retained, new users unmarked, cleanup entry points refuse to execute (local simulation).');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
