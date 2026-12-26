'use strict';
// Local runtime configuration checks, no real provider contacted.
const {spawn}=require('node:child_process'),net=require('node:net'),assert=require('node:assert/strict');
async function port(){return new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p))})})}
(async()=>{for(const [name,values] of [['missing enforcement',{SUPABASE_CAPTCHA_ENFORCED:'false',TURNSTILE_SITE_KEY:'fixture'}],['missing site key',{SUPABASE_CAPTCHA_ENFORCED:'true',TURNSTILE_SITE_KEY:''}]]){
 const p=await port(),env={...process.env,NODE_ENV:'production',VERCEL_ENV:'preview',STAGING_AUTH_ENABLED:'true',STAGING_LOGIN_CAPTCHA_REQUIRED:'true',STAGING_AUTH_ORIGIN:'https://fixture.example.test',SUPABASE_URL:'https://127.0.0.1:1',SUPABASE_PUBLISHABLE_KEY:'fixture',DATABASE_URL:'postgresql://fixture@127.0.0.1:1/fixture',...values};
 const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(p)],{env,stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
 try{let ready=false;for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error(log);try{if((await fetch(`http://127.0.0.1:${p}`)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}assert(ready,log);
 const res=await fetch(`http://127.0.0.1:${p}/api/staging/session`,{method:'POST',headers:{origin:'https://fixture.example.test','content-type':'application/json'},body:JSON.stringify({email:'fixture@example.test',password:'fixture-only',captchaToken:'fixture-token'})});assert.equal(res.status,503);assert.equal(res.headers.get('set-cookie'),null);
 console.log(`Local preview login fails closed: ${name}`);
 }finally{child.kill('SIGTERM');await new Promise(r=>child.once('exit',r))}
}})().catch(e=>{console.error(e);process.exitCode=1});
