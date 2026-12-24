// HTTP wiring test using synthetic sessions, a PGlite session store and mocked
// Supabase Auth/PostgREST. No real JWT signature or remote account is tested.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net'),tls=require('node:tls'),http=require('node:http'),crypto=require('node:crypto');
const {spawn,execFileSync}=require('node:child_process'),{PGlite}=require('@electric-sql/pglite'),{PGLiteSocketServer}=require('@electric-sql/pglite-socket');
async function listen(s){await new Promise((ok,fail)=>{s.once('error',fail);s.listen(0,'127.0.0.1',ok)});return s.address().port}
async function close(s){if(s?.listening)await new Promise(ok=>s.close(ok))}
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'journey-http-'));let db,socket,proxy,auth,app;const sockets=new Set();try{
 const key=path.join(dir,'tls.key'),cert=path.join(dir,'tls.crt');execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-keyout',key,'-out',cert,'-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'ignore'});
 db=new PGlite();await db.exec('create schema app_private;create table app_private.staging_sessions(session_hash text primary key,access_token text,user_id uuid,expires_at timestamptz)');
 const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',reviewer='10000000-0000-4000-8000-000000000003',id='20000000-0000-4000-8000-000000000001';const users={owner,other,reviewer},cookies={};
 for(const [token,user] of Object.entries(users)){const handle=crypto.randomBytes(32).toString('base64url');cookies[token]='__Host-yn-stage='+handle;await db.query("insert into app_private.staging_sessions values($1,$2,$3,now()+interval '10 minutes')",[crypto.createHash('sha256').update(handle).digest('hex'),token,user])}
 socket=new PGLiteSocketServer({db,host:'127.0.0.1',port:0,maxConnections:5});await socket.start();const context=tls.createSecureContext({key:fs.readFileSync(key),cert:fs.readFileSync(cert)});
 proxy=net.createServer(s=>{sockets.add(s);s.on('close',()=>sockets.delete(s));s.once('error',()=>{});s.once('data',first=>{if(first.length!==8||first.readInt32BE(4)!==80877103){s.destroy();return}s.write('S');const enc=new tls.TLSSocket(s,{isServer:true,secureContext:context});enc.on('error',()=>enc.destroy());enc.once('secure',()=>{const down=net.connect(socket.port,'127.0.0.1');sockets.add(down);down.on('close',()=>sockets.delete(down));down.on('error',()=>enc.destroy());enc.on('error',()=>down.destroy());enc.pipe(down).pipe(enc)})})});const dbPort=await listen(proxy);
 const calls=[];let draft=null,submission=null,redirectAuth=false,redirectRpc=false,stallAuth=false,redirectHits=0;
 auth=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.setHeader('x-supabase-api-version','2024-01-01');if(req.url==='/fixture-redirect'){redirectHits++;res.writeHead(200);return res.end('{}')}const token=(req.headers.authorization||'').replace(/^Bearer /,'');if(req.url==='/auth/v1/user'){if(stallAuth){req.resume();return}if(redirectAuth){res.writeHead(307,{location:`http://127.0.0.1:${authPort}/fixture-redirect`});return res.end()}if(!users[token]){res.writeHead(401);return res.end('{}')}return res.end(JSON.stringify({id:users[token],aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}))}
 if(!req.url.startsWith('/rest/v1/rpc/')||!users[token]){res.writeHead(401);return res.end('{}')}if(redirectRpc){res.writeHead(307,{location:`http://127.0.0.1:${authPort}/fixture-redirect`});return res.end()}let body='';req.on('data',c=>body+=c);req.on('end',()=>{const name=req.url.split('/').pop(),input=body?JSON.parse(body):{};calls.push({name,token,input});let result=[];
 switch(name){case 'journey_draft_create':draft={id,name:input.p_name,category:input.p_category,description:input.p_description,address:input.p_address,hours:input.p_hours,latitude:null,longitude:null,owner:token};result=[draft];break;
 case 'journey_draft_list':result=draft&&draft.owner===token?[draft]:[];break;
 case 'journey_submission_create':submission={id:'30000000-0000-4000-8000-000000000001',draft_id:input.p_draft,name:draft.name,status:'pending',owner:token};result=[submission];break;
 case 'journey_submission_list':result=submission&&submission.owner===token?[submission]:[];break;
 case 'journey_review_queue':if(token!=='reviewer'){res.writeHead(403);return res.end(JSON.stringify({code:'42501',message:'Reviewer required'}))}result=submission?.status==='pending'?[submission]:[];break;
 case 'journey_review_decide':if(input.p_note==='حالة قديمة'){res.writeHead(400);return res.end(JSON.stringify({code:'P0001',message:'Submission withdrawn'}))}if(token!=='reviewer'){res.writeHead(403);return res.end(JSON.stringify({code:'42501',message:'Reviewer required'}))}submission.status=input.p_decision;submission.decision_note=input.p_note;result=[submission];break;
 case 'journey_publications':result=token==='owner'?[{id,name:'مكان تجريبي',visible:true}]:[];break;case 'journey_unpublish':result=token==='owner'&&input.p_id===id;break;default:res.writeHead(500);return res.end('{}')}
 res.end(JSON.stringify(result));});});const authPort=await listen(auth);
 const p=net.createServer(),port=await listen(p);await close(p);
 app=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(port)],{env:{...process.env,NODE_EXTRA_CA_CERTS:cert,VERCEL_ENV:'preview',CLOSED_BETA_JOURNEY_ENABLED:'true',JWT_JOURNEY_ENABLED:'true',OWNER_PUBLICATION_PROTOTYPE_ENABLED:'true',DRAFT_API_ENABLED:'true',REVIEW_API_ENABLED:'true',STAGING_AUTH_ENABLED:'true',STAGING_AUTH_ORIGIN:'https://staging.example.test',SUPABASE_URL:`http://127.0.0.1:${authPort}`,SUPABASE_PUBLISHABLE_KEY:'fixture-key',DATABASE_URL:`postgresql://postgres@127.0.0.1:${dbPort}/postgres`},stdio:['ignore','pipe','pipe']});
 await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(Error('app startup timeout')),20000);app.stdout.on('data',x=>{if(String(x).includes('Ready')){clearTimeout(t);ok()}});app.once('exit',c=>{clearTimeout(t);fail(Error(`app exited ${c}`))})});
 async function call(token,url,method='GET',body,extra={}){const headers={cookie:cookies[token],...extra};if(method!=='GET'&&!headers.origin)headers.origin='https://staging.example.test';if(body){headers['content-type']='application/json'}const r=await fetch(`http://127.0.0.1:${port}${url}`,{method,headers,body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}}
 const input={name:'مكان تجريبي',category:'cafe',description:'وصف',address:'عنوان',hours:'',latitude:null,longitude:null};
 // Credential-bearing Auth and RPC requests reject redirects, including same-origin.
 redirectAuth=true;const badAuth=await call('owner','/api/drafts');redirectAuth=false;assert.notEqual(badAuth.status,200);assert.equal(redirectHits,0);
 redirectRpc=true;const badRpc=await call('owner','/api/drafts');redirectRpc=false;assert.equal(badRpc.status,503);assert.equal(redirectHits,0);
 stallAuth=true;const started=Date.now(),stalled=await call('owner','/api/drafts');stallAuth=false;assert.notEqual(stalled.status,200);assert(Date.now()-started<12000,'Auth verification exceeded its bound');

 assert.equal((await call('owner','/api/drafts','GET',undefined,{authorization:'Bearer reviewer'})).status,401);
 assert.equal((await call('owner','/api/drafts','POST',input,{origin:'https://evil.example.test'})).status,401);
 // Both create and update validate before any provider RPC, including pasted lines.
 const beforeInvalid=calls.length;
 for(const patch of [{name:'أ'.repeat(81)},{name:'مكان\nآخر'},{name:'مكان\rآخر'},{name:'   '},{name:'!@#'},{name:'مكان\u202e'},{description:'و'.repeat(1001)},{description:'bad\u0001text'}]){
  assert.equal((await call('owner','/api/drafts','POST',{...input,...patch})).status,400);
  assert.equal((await call('owner',`/api/drafts/${id}`,'PATCH',{...input,...patch})).status,400);
 }
 assert.equal(calls.length,beforeInvalid);
 const cleaned=await call('owner','/api/drafts','POST',{...input,name:'  مقهى   القمر  ',description:'  سطر أول\r\nسطر ثانٍ  '});
 assert.equal(cleaned.status,201);assert.equal(cleaned.data.draft.name,'مقهى القمر');assert.equal(cleaned.data.draft.description,'سطر أول\nسطر ثانٍ');
 assert.equal((await call('owner','/api/drafts','POST',{...input,name:'أ'.repeat(80),description:'و'.repeat(1000)})).status,201);
 const created=await call('owner','/api/drafts','POST',input);assert.equal(created.status,201);assert.equal(created.data.draft.name,input.name);
 assert.equal((await call('other','/api/drafts')).data.drafts.length,0);assert.equal((await call('owner','/api/drafts')).data.drafts.length,1);
 assert.equal((await call('owner','/api/submissions','POST',{draftId:id})).status,201);assert.equal((await call('other','/api/review')).status,403);assert.equal((await call('reviewer','/api/review')).data.submissions.length,1);
 assert.equal((await call('reviewer','/api/review/30000000-0000-4000-8000-000000000001','PATCH',{decision:'rejected',note:' '})).status,400);
 const stale=await call('reviewer','/api/review/30000000-0000-4000-8000-000000000001','PATCH',{decision:'approved',note:'حالة قديمة'});assert.equal(stale.status,409);assert.match(stale.data.error,/ألغى صاحب المكان النشر/);
 const decided=await call('reviewer','/api/review/30000000-0000-4000-8000-000000000001','PATCH',{decision:'rejected',note:'غير مكتمل'});assert.equal(decided.status,200);assert.equal(decided.data.submission.decision_note,'غير مكتمل');
 assert.equal((await call('owner','/api/owner-publications')).data.publications.length,1);assert.equal((await call('other','/api/owner-publications')).data.publications.length,0);assert.equal((await call('other',`/api/owner-publications/${id}`,'POST')).status,404);assert.equal((await call('owner',`/api/owner-publications/${id}`,'POST')).status,200);
 assert(calls.some(c=>c.name==='journey_draft_create'&&c.token==='owner'));assert(calls.some(c=>c.name==='journey_review_decide'&&c.token==='reviewer'));assert(!calls.some(c=>c.name==='journey_review_decide'&&c.input.p_note===' '));
 console.log('JWT journey HTTP wiring passed with mocked Auth/PostgREST and synthetic cookies; not a live JWT test.');
 }finally{if(app){app.kill('SIGTERM');await Promise.race([new Promise(ok=>app.once('exit',ok)),new Promise(ok=>setTimeout(ok,2000))])}for(const s of sockets)s.destroy();await close(proxy);await close(auth);if(socket)await socket.stop();if(db)await db.close();fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
