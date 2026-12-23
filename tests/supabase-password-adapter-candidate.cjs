'use strict';
// Real supabase-js client against a fake fetch provider; fixtures have no real
// secrets. Mock Auth accepts synthetic tokens and does NOT test signatures,
// Supabase settings, rate limits, MFA, CAPTCHA or password-update concurrency.
const assert=require('node:assert/strict'),{makeSupabasePasswordAdapter}=require('../experiments/production-candidate/supabase-password-adapter.cjs');
const origin='https://fixture.supabase.test',uid='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',sid='10000000-0000-4000-8000-000000000001';
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(claims){return `${encode({alg:'HS256',typ:'JWT'})}.${encode(claims)}.${Buffer.from('fake-signature').toString('base64url')}`}
(async()=>{
 const calls=[],captchas=['fixture-captcha-one','fixture-captcha-two'];let issuer=origin+'/auth/v1',sub=uid,sessionId=sid,denyGetUser=false;
 const user={id:uid,aud:'authenticated',role:'authenticated',email:'fixture@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
 const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','x-supabase-api-version':'2024-01-01'}});
 async function fakeFetch(input,init={}){
  assert.equal(init.redirect,'error');const url=new URL(typeof input==='string'?input:input.url),method=(init.method||'GET').toUpperCase(),body=init.body?JSON.parse(String(init.body)):null;calls.push({url:url.pathname,method,body});
  if(url.pathname==='/auth/v1/token'&&method==='POST'){
   if(body.password!=='fixture-current-password')return response({code:'invalid_credentials',msg:'provider-private-fixture'},400);
   const jwt=token({iss:issuer,sub,aud:'authenticated',session_id:sessionId,exp:Math.floor(Date.now()/1000)+600});
   return response({access_token:jwt,token_type:'bearer',expires_in:600,refresh_token:'private-refresh-fixture',user});
  }
  if(url.pathname==='/auth/v1/user'&&method==='GET')return denyGetUser?response({code:'bad_jwt',msg:'private'},401):response(user);
  if(url.pathname==='/auth/v1/user'&&method==='PUT')return body.current_password==='fixture-current-password'&&body.password==='fixture-new-password'?response(user):response({code:'current_password_mismatch'},400);
  return response({code:'unexpected'},404);
 }
 assert.throws(()=>makeSupabasePasswordAdapter({url:'http://fixture.supabase.test',publishableKey:'public-fixture',fetchFn:fakeFetch,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>''}),/INVALID_CONFIG/);
 assert.throws(()=>makeSupabasePasswordAdapter({url:origin+'/extra',publishableKey:'public-fixture',fetchFn:fakeFetch,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>''}),/INVALID_CONFIG/);
 assert.throws(()=>makeSupabasePasswordAdapter({url:origin,publishableKey:'public-fixture',fetchFn:fakeFetch,takeCaptcha:async()=>'',providerCurrentPasswordEnforced:false}),/INVALID_CONFIG/);
 const adapter=makeSupabasePasswordAdapter({url:origin,publishableKey:'public-fixture',fetchFn:fakeFetch,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>captchas.shift()});
 const first=await adapter.authenticate('fixture@example.test','fixture-current-password');
 assert.deepEqual(first,{userId:uid,sessionId:sid});assert(adapter.isAuthenticatedSession(first));assert(!adapter.isAuthenticatedSession({...first}));assert(!JSON.stringify(first).includes('private-refresh-fixture'));
 const login=calls.find(c=>c.url==='/auth/v1/token');assert.equal(login.body.gotrue_meta_security.captcha_token,'fixture-captcha-one');
 const before=calls.length;assert.equal(await adapter.updatePassword({userId:uid,sessionId:sid},'fixture-current-password','fixture-new-password'),false);assert.equal(calls.length,before);
 assert.equal(await adapter.updatePassword(first,'fixture-current-password','fixture-new-password'),true);
 const update=calls.find(c=>c.url==='/auth/v1/user'&&c.method==='PUT');assert.equal(update.body.current_password,'fixture-current-password');assert.equal(update.body.password,'fixture-new-password');
 const second=await adapter.authenticate('fixture@example.test','fixture-current-password');assert.equal(second.userId,uid);
 assert.equal(calls.filter(c=>c.url==='/auth/v1/token')[1].body.gotrue_meta_security.captcha_token,'fixture-captcha-two');
 const last=calls.length;assert.equal(await adapter.authenticate('fixture@example.test','fixture-current-password'),null);assert.equal(calls.length,last);
 const repeated=makeSupabasePasswordAdapter({url:origin,publishableKey:'public-fixture',fetchFn:fakeFetch,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>'same-fixture-captcha'});
 assert.ok(await repeated.authenticate('fixture@example.test','fixture-current-password'));const beforeRepeat=calls.length;assert.equal(await repeated.authenticate('fixture@example.test','fixture-current-password'),null);assert.equal(calls.length,beforeRepeat);
 const withCaptcha=()=>makeSupabasePasswordAdapter({url:origin,publishableKey:'public-fixture',fetchFn:fakeFetch,providerCurrentPasswordEnforced:true,takeCaptcha:async()=>'fixture-captcha'});
 issuer='https://wrong-project.example/auth/v1';assert.equal(await withCaptcha().authenticate('fixture@example.test','fixture-current-password'),null);issuer=origin+'/auth/v1';
 sub='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';assert.equal(await withCaptcha().authenticate('fixture@example.test','fixture-current-password'),null);sub=uid;
 sessionId='invalid';assert.equal(await withCaptcha().authenticate('fixture@example.test','fixture-current-password'),null);sessionId=sid;
 denyGetUser=true;assert.equal(await withCaptcha().authenticate('fixture@example.test','fixture-current-password'),null);
 console.log('Supabase adapter wiring: real client with mocked Auth, claims, challenge tokens and current_password; no real JWT/CAPTCHA/MFA verified.');
})().catch(e=>{console.error(e);process.exitCode=1});
