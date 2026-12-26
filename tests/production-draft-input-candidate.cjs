'use strict';
// Isolated PGlite only. Not a live Supabase migration or exhaustive Unicode review.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;
 insert into auth.users values ('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');`);
 for(const file of ['001_draft_foundation.sql','002_password_gate.sql','005_draft_input_constraints.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+file,'utf8'));
 const uid='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';await db.query('insert into yn_owner_candidate.password_gate values($1,false)',[uid]);
 async function run(sql,params=[]){await db.exec('begin');try{await db.exec('set local role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,true)",[uid]);const r=await db.query(sql,params);await db.exec('commit');return r.rows}catch(e){await db.exec('rollback');throw e}}
 const [{id}]=await run('insert into yn_owner_candidate.drafts(name,category,address,phone,hours,description) values($1,$2,$3,$4,$5,$6) returning id',['مقهى النيل','cafe','شارع ١\nالقاهرة','+٢٠ ١٢٣-٤٥٦','السبت\t٩–١٠','وصف عربي']);
 for(const [column,value] of [['name','مقهى\u0001'],['name','مقهى\u202e'],['name','اسم\u2028آخر'],['address','شارع\u0007'],['hours','٩\u0085١٠'],['description','نص\u2066مخفي'],['phone','+20; DROP'],['phone','+20\n123'],['phone','++20'],['phone','20+3'],['phone','+'],['phone','1'.repeat(31)]]){
  await assert.rejects(run(`update yn_owner_candidate.drafts set ${column}=$1 where id=$2`,[value,id]),e=>e.code==='23514',`${column} invalid accepted`);
 }
 const [unchanged]=await run('select name,phone from yn_owner_candidate.drafts where id=$1',[id]);assert.equal(unchanged.name,'مقهى النيل');assert.equal(unchanged.phone,'+٢٠ ١٢٣-٤٥٦');
 await run('update yn_owner_candidate.drafts set phone=$1 where id=$2',['1'.repeat(30),id]);assert.equal((await run('select phone from yn_owner_candidate.drafts where id=$1',[id]))[0].phone.length,30);
 console.log('Draft candidate input controls passed with Arabic fixtures in local PGlite; not a real Supabase locale or comprehensive content validation test.');
 }finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
