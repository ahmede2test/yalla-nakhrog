'use strict';
// End-to-end fixture: Next dev + fake HTTPS Auth + disposable PGlite over a
// local TLS proxy. No real Supabase/Vercel, CAPTCHA, MFA or real JWT verification.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net'),tls=require('node:tls'),https=require('node:https'),crypto=require('node:crypto');
const {spawn,execFileSync}=require('node:child_process'),{PGlite}=require('@electric-sql/pglite'),{PGLiteSocketServer}=require('@electric-sql/pglite-socket');
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const observed=process.env.TEST_OBSERVED_CORE==='1';
async function listen(s){await new Promise((ok,fail)=>{s.once('error',fail);s.listen(0,'127.0.0.1',ok)});return s.address().port}
async function close(s){if(s?.listening)await new Promise(ok=>s.close(ok))}
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yn-password-fixture-'));let db,socket,proxy,auth,app;const sockets=new Set(),logs=[];try{
 const key=path.join(dir,'tls.key'),cert=path.join(dir,'tls.crt');execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-keyout',key,'-out',cert,'-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'ignore'});
 db=new PGlite();
 if(observed){
  await db.exec(fs.readFileSync('experiments/production-observed-core/auth-fixture.sql','utf8'));
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema app_private;create table app_private.staging_sessions(session_hash text primary key,access_token text,user_id uuid,expires_at timestamptz);`);
  await db.exec(fs.readFileSync('experiments/production-observed-core/password-finalize-experiment.sql','utf8'));
 }else{
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key,encrypted_password text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid(),auth.jwt() to authenticated,anon;
 create schema app_private;create table app_private.staging_sessions(session_hash text primary key,access_token text,user_id uuid,expires_at timestamptz);`);
 for(const file of ['001_draft_foundation.sql','002_password_gate.sql','003_submission_snapshot.sql','004_review_decisions.sql','005_draft_input_constraints.sql','006_password_change_detection.sql','007_gate_compare_and_set.sql','008_csv_import.sql','009_bound_password_generation.sql','010_bound_auth_sessions.sql','011_atomic_password_finalize.sql'])await db.exec(fs.readFileSync('experiments/production-candidate/'+file,'utf8'));
 }
 const a='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',c='cccccccc-cccc-4ccc-accc-cccccccccccc',d='dddddddd-dddd-4ddd-addd-dddddddddddd',temporary='fixture-temporary-password',next='fixture-new-password-123';
 await db.query('insert into auth.users(id,encrypted_password) values($1,$5),($2,$5),($3,$5),($4,$5)',[a,b,c,d,'fake-initial']);
 const users=new Map([[a,{email:'a@example.test',password:temporary}],[b,{email:'b@example.test',password:temporary}],[c,{email:'c@example.test',password:temporary}],[d,{email:'d@example.test',password:temporary}]]),tokens=new Map(),cookies={},issuedCaptchas=[];let seq=0,authOrigin='',denyNewForB=false,mismatchIdentity=false;
 const profile=uid=>({id:uid,aud:'authenticated',role:'authenticated',email:users.get(uid).email,app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'});
 function issue(uid){const sid='20000000-0000-4000-8000-'+String(++seq).padStart(12,'0');const token=`${encode({alg:'HS256',typ:'JWT'})}.${encode({iss:authOrigin+'/auth/v1',sub:uid,aud:'authenticated',session_id:sid,exp:Math.floor(Date.now()/1000)+600})}.${Buffer.from('fake-signature').toString('base64url')}`;tokens.set(token,uid);return token}
 socket=new PGLiteSocketServer({db,host:'127.0.0.1',port:0,maxConnections:8});await socket.start();const context=tls.createSecureContext({key:fs.readFileSync(key),cert:fs.readFileSync(cert)});
 proxy=net.createServer(s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));s.once('error',()=>{});s.once('data',first=>{if(first.length!==8||first.readInt32BE(4)!==80877103){s.destroy();return}s.write('S');const enc=new tls.TLSSocket(s,{isServer:true,secureContext:context});enc.on('error',()=>enc.destroy());enc.once('secure',()=>{const down=net.connect(socket.port,'127.0.0.1');sockets.add(down);down.on('close',()=>sockets.delete(down));down.on('error',()=>enc.destroy());enc.on('error',()=>down.destroy());enc.pipe(down).pipe(enc)})})});const dbPort=await listen(proxy);
 auth=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},async(req,res)=>{try{res.setHeader('Content-Type','application/json');res.setHeader('x-supabase-api-version','2024-01-01');let raw='';for await(const chunk of req)raw+=chunk;const body=raw?JSON.parse(raw):{},uid=tokens.get((req.headers.authorization||'').replace(/^Bearer /i,''));
  const send=(status,value)=>{res.writeHead(status);res.end(JSON.stringify(value))};
  if(req.url?.startsWith('/auth/v1/token')&&req.method==='POST'){
   issuedCaptchas.push(body.gotrue_meta_security?.captcha_token);const found=[...users.entries()].find(([,u])=>u.email===body.email&&u.password===body.password);
   if(!found)return send(400,{code:'invalid_credentials',msg:'fake provider error'});
   if(found[0]===b&&denyNewForB&&body.password===next)return send(503,{code:'unavailable'});
   const token=issue(found[0]);if(observed){const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[claims.session_id,found[0]])}return send(200,{access_token:token,token_type:'bearer',expires_in:600,refresh_token:'fake-refresh',user:profile(found[0])});
  }
  if(req.url==='/auth/v1/user'&&req.method==='GET')return uid?send(200,profile(mismatchIdentity?b:uid)):send(401,{code:'invalid_jwt'});
  if(req.url==='/auth/v1/user'&&req.method==='PUT'){
   if(!uid||users.get(uid).password!==body.current_password)return send(400,{code:'current_password_mismatch'});
   users.get(uid).password=body.password;await db.query('update auth.users set encrypted_password=$1 where id=$2',['fake-update-'+(++seq),uid]);
   // PGlite fixture clock is sometimes millisecond precision; force a later
   // login-start time for this simulation. This is NOT a production solution.
   await new Promise(resolve=>setTimeout(resolve,8));return send(200,profile(uid));
  }
  return send(404,{code:'not_found'});
 }catch{res.writeHead(500);res.end('{}')}});const authPort=await listen(auth);authOrigin=`https://127.0.0.1:${authPort}`;
 for(const uid of [a,b,c,d]){const handle=crypto.randomBytes(32).toString('base64url'),access=issue(uid);cookies[uid]='__Host-yn-stage='+handle;await db.query("insert into app_private.staging_sessions values($1,$2,$3,now()+interval '10 minutes')",[crypto.createHash('sha256').update(handle).digest('hex'),access,uid])}
 const reservation=net.createServer(),port=await listen(reservation);await close(reservation);
 app=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev','--hostname','127.0.0.1','--port',String(port)],{env:{...process.env,NODE_EXTRA_CA_CERTS:cert,VERCEL_ENV:'preview',CLOSED_BETA_JOURNEY_ENABLED:'true',LOCAL_CANDIDATE_PASSWORD_ROUTE:'true',LOCAL_FIXTURES_ONLY:'true',LOCAL_FIXTURE_CURRENT_PASSWORD_REQUIRED:'true',LOCAL_FIXTURE_OBSERVED_CORE:observed?'true':'false',STAGING_AUTH_ENABLED:'true',STAGING_AUTH_ORIGIN:'https://fixture.example.test',SUPABASE_URL:authOrigin,SUPABASE_PUBLISHABLE_KEY:'fixture-public-key',DATABASE_URL:`postgresql://postgres@127.0.0.1:${dbPort}/postgres`},stdio:['ignore','pipe','pipe']});
 app.stdout.on('data',chunk=>logs.push(String(chunk)));app.stderr.on('data',chunk=>logs.push(String(chunk)));
 await new Promise((ok,fail)=>{const timer=setTimeout(()=>fail(Error('Next fixture startup timeout')),30000);app.stdout.on('data',chunk=>{if(String(chunk).includes('Ready')){clearTimeout(timer);ok()}});app.once('exit',code=>{clearTimeout(timer);fail(Error(`Next fixture exited ${code}`))})});
 async function request(uid,body,headers={}){const r=await fetch(`http://127.0.0.1:${port}/api/account/local-password-change`,{method:'POST',headers:{'content-type':'application/json',origin:'https://fixture.example.test',...(uid?{cookie:cookies[uid]}:{}),...headers},body:JSON.stringify(body)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')}}
 const gateQuery=observed?'select must_change from app.accounts where user_id=$1':'select must_change from yn_owner_candidate.password_gate where user_id=$1';
 const input={currentPassword:temporary,newPassword:next,captchaTokens:['fixture-captcha-one','fixture-captcha-two']};
 async function gateStatus(uid){const r=await fetch(`http://127.0.0.1:${port}/api/account/local-password-change`,{headers:uid?{cookie:cookies[uid]}:{}});return {status:r.status,data:await r.json()}}
 assert.equal((await gateStatus(null)).status,401);assert.deepEqual((await gateStatus(a)).data,{mustChange:true});
 assert.equal((await request(null,input)).status,401);
 assert.equal((await request(a,input,{origin:'https://other.example.test'})).status,403);
 assert.equal((await request(a,input,{authorization:'Bearer forged-fixture'})).status,401);
 assert.equal((await request(a,{...input,captchaTokens:['same','same']})).status,400);
 assert.equal((await request(a,{...input,userId:b})).status,400); // identity cannot come from caller
 assert.equal((await request(a,{...input,newPassword:'x'.repeat(9000)})).status,400);
 mismatchIdentity=true;assert.equal((await request(a,input)).status,401);mismatchIdentity=false;
 assert.equal((await request(a,{...input,currentPassword:'wrong-fixture'})).status,401);
 assert.equal((await db.query(gateQuery,[a])).rows[0].must_change,true);
 const changed=await request(a,input);assert.equal(changed.status,200);assert.match(changed.cookie,/Max-Age=0/);assert(!JSON.stringify(changed.data).includes(next));
 assert.deepEqual(issuedCaptchas.slice(-2),input.captchaTokens);const [gate]=(await db.query(observed?'select must_change,pw_version as password_generation from app.accounts where user_id=$1':'select must_change,password_generation from yn_owner_candidate.password_gate where user_id=$1',[a])).rows;
 assert.equal(gate.must_change,false);assert.equal(Number(gate.password_generation),observed?1:2);if(observed){assert.equal((await db.query('select id from auth.sessions where user_id=$1',[a])).rows.length,1)}else{assert.equal((await db.query('select session_id from yn_owner_candidate.session_bindings where user_id=$1',[a])).rows.length,1)}
 assert.equal((await db.query('select user_id from app_private.staging_sessions where user_id=$1',[a])).rows.length,0);assert.equal((await request(a,input)).status,401);assert.equal((await gateStatus(a)).status,401);
 // If reauthentication fails after the provider changed the password, the
 // result is explicitly uncertain, the gate remains closed and cookie cleared.
 denyNewForB=true;const uncertain=await request(b,input);assert.equal(uncertain.status,503);assert.equal(uncertain.data.code,'CHANGE_UNCONFIRMED');assert.match(uncertain.cookie,/Max-Age=0/);
 assert.equal((await db.query(gateQuery,[b])).rows[0].must_change,true);
 assert.equal((await db.query('select user_id from app_private.staging_sessions where user_id=$1',[b])).rows.length,0);
 if(process.env.LOCAL_PASSWORD_HTTP_UI==='1'){
  // Browser + real local Next route, fake TLS provider/PGlite. The harness
  // injects fixture Origin and cookie headers, so this is NOT a real browser
  // cookie/origin, real Auth, production or Vercel test.
  const {chromium}=require('playwright-core');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
  try{for(const [width,uid] of [[390,c],[1440,d]]){
   const page=await browser.newPage({viewport:{width,height:900}});
   async function relay(route){const req=route.request(),url=new URL(req.url()),headers={cookie:cookies[uid],origin:'https://fixture.example.test'};if(req.method()==='POST')headers['content-type']='application/json';
    const result=await fetch(`http://127.0.0.1:${port}${url.pathname}`,{method:req.method(),headers,...(req.method()==='POST'?{body:req.postData()}: {})});
    await route.fulfill({status:result.status,contentType:'application/json',body:await result.text()});}
   await page.route('**/api/staging/session',relay);await page.route('**/api/account/local-password-change',relay);
   await page.goto(`http://127.0.0.1:${port}/account`);await page.getByText('يجب تغيير كلمة السر التجريبية قبل متابعة هذا الاختبار.').waitFor();
   assert.equal(await page.getByRole('link',{name:'انتقل إلى مساحة صاحب المكان'}).count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const out=`docs/visual-checks/${observed?'observed-local-password-gate':'local-password-gate'}/${width}`;fs.mkdirSync(out,{recursive:true});await page.screenshot({path:`${out}/integrated-fixture.jpg`,fullPage:true});
   await page.getByLabel('كلمة السر الحالية').fill(temporary);await page.getByLabel('كلمة السر الجديدة',{exact:true}).fill(next);await page.getByLabel('تأكيد كلمة السر الجديدة').fill(next);
   await page.getByLabel('رمز الاختبار الأول').fill('fixture-captcha-one');await page.getByLabel('رمز الاختبار الثاني').fill('fixture-captcha-two');await page.getByRole('button',{name:'تغيير كلمة السر التجريبية'}).click();
   await page.getByText('تم التغيير في الاختبار المحلي فقط. سجّل الدخول من جديد.').waitFor();assert.equal((await db.query(gateQuery,[uid])).rows[0].must_change,false);
   assert.equal((await db.query('select user_id from app_private.staging_sessions where user_id=$1',[uid])).rows.length,0);await page.close();console.log(`Local password UI + HTTP fixture ${width} passed`);
  }}finally{await browser.close()}
 }
 const output=logs.join('');for(const secret of [temporary,next,'fixture-captcha-one','fake-refresh'])assert(!output.includes(secret),'fixture credential appeared in app logs');
 console.log(`${observed?'Observed-core':'Candidate'} local password HTTP: loopback-only Next dev, TLS fake Auth + PGlite, session/origin guards, success and uncertain failure passed. No real Supabase, JWT, CAPTCHA or MFA.`);
 }finally{if(app){app.kill('SIGTERM');await Promise.race([new Promise(ok=>app.once('exit',ok)),new Promise(ok=>setTimeout(ok,2000))])}for(const s of sockets)s.destroy();await close(proxy);await close(auth);if(socket)await socket.stop();if(db)await db.close();fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
