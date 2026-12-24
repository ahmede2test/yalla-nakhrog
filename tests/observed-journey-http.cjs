// HTTP wiring for the six-field preview with fake Auth/PostgREST and disposable PGlite. Not real Supabase.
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

 for(const f of ['auth-fixture.sql','workflow-fixture.sql','workflow-rpc-experiment.sql','workflow-reads-experiment.sql','password-finalize-experiment.sql'])await db.exec(fs.readFileSync('experiments/production-observed-core/'+f,'utf8'));
 const sessionIds={};for(const [token,uid] of Object.entries(users)){const sid=crypto.randomUUID();sessionIds[token]=sid;await db.query('insert into auth.users(id) values($1)',[uid]);await db.query("update app.accounts set must_change=false,pw_changed_at=now()-interval '1 hour' where user_id=$1",[uid]);await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[sid,uid])}await db.query("update app.accounts set role='admin' where user_id=$1",[reviewer]);
 let queue=Promise.resolve();const serial=fn=>{const task=queue.then(fn,fn);queue=task.catch(()=>{});return task};let calls=0;
 auth=http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.setHeader('x-supabase-api-version','2024-01-01');const token=(req.headers.authorization||'').replace(/^Bearer /,'');
 if(req.url==='/auth/v1/user'){if(!users[token]){res.writeHead(401);return res.end('{}')}return res.end(JSON.stringify({id:users[token],aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'}))}
 if(!req.url.startsWith('/rest/v1/rpc/')||!users[token]){res.writeHead(401);return res.end('{}')}let body='';req.on('data',c=>body+=c);req.on('end',()=>serial(async()=>{const name=req.url.split('/').pop(),input=body?JSON.parse(body):{};calls++;
 const specs={experimental_place_save:['select public.experimental_place_save($1,$2,$3,$4,$5,$6,$7) as result',['p_id','p_name','p_category','p_address','p_phone','p_hours','p_description'],true],experimental_place_submit:['select public.experimental_place_submit($1) as result',['p_id'],true],experimental_place_delete:['select public.experimental_place_delete($1) as result',['p_id'],true],experimental_review:['select public.experimental_review($1,$2,$3) as result',['p_submission','p_decision','p_note'],true],experimental_owner_places:['select * from public.experimental_owner_places($1,$2)',['p_after','p_limit'],false],experimental_owner_submissions:['select * from public.experimental_owner_submissions($1,$2,$3)',['p_before_at','p_before_id','p_limit'],false],experimental_review_queue:['select * from public.experimental_review_queue($1,$2)',['p_after','p_limit'],false]};
 if(!specs[name]){res.writeHead(404);return res.end('{}')}const [sql,keys,scalar]=specs[name];try{await db.exec('begin; set local role authenticated');await db.query("select set_config('fixture.sub',$1,true),set_config('fixture.claims',$2,true)",[users[token],JSON.stringify({sub:users[token],session_id:sessionIds[token],aal:token==='reviewer'?'aal2':'aal1'})]);const result=await db.query(sql,keys.map(k=>input[k]??null));await db.exec('commit');res.end(JSON.stringify(scalar?result.rows[0].result:result.rows))}catch(e){await db.exec('rollback');res.writeHead(400);res.end(JSON.stringify({code:e.code||'XX000',message:'fixture error'}))}
 }).catch(()=>{res.writeHead(500);res.end('{}')}));});const authPort=await listen(auth);
 const p=net.createServer(),port=await listen(p);await close(p);
 app=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(port)],{env:{...process.env,NODE_EXTRA_CA_CERTS:cert,VERCEL_ENV:'preview',CLOSED_BETA_JOURNEY_ENABLED:'true',OBSERVED_JOURNEY_PREVIEW_ENABLED:'true',CSV_REVIEW_PREVIEW_ENABLED:'true',DRAFT_API_ENABLED:'true',REVIEW_API_ENABLED:'true',STAGING_AUTH_ENABLED:'true',STAGING_AUTH_ORIGIN:'https://staging.example.test',SUPABASE_URL:`http://127.0.0.1:${authPort}`,SUPABASE_PUBLISHABLE_KEY:'fixture-key',DATABASE_URL:`postgresql://postgres@127.0.0.1:${dbPort}/postgres`},stdio:['ignore','pipe','pipe']});
 await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(Error('app startup timeout')),20000);app.stdout.on('data',x=>{if(String(x).includes('Ready')){clearTimeout(t);ok()}});app.once('exit',c=>{clearTimeout(t);fail(Error(`app exited ${c}`))})});
 async function call(token,url,method='GET',body,extra={}){const headers={cookie:cookies[token],...extra};if(method!=='GET'&&!headers.origin)headers.origin='https://staging.example.test';if(body)headers['content-type']='application/json';const r=await fetch(`http://127.0.0.1:${port}${url}`,{method,headers,body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}}
 const input={name:'  مكان   تجريبي ',category:'cafe',address:'شبين',phone:'+20 100 000 0000',hours:'كل يوم',description:'وصف'};
 for(const url of ['/api/drafts?after=bad','/api/review?after=bad','/api/submissions?before_at=bad','/api/submissions?before_id=bad&before_at=2026-01-01T00%3A00%3A00Z','/api/drafts?after=bad&after=bad'])assert.equal((await call(url.startsWith('/api/review')?'reviewer':'owner',url)).status,400);
 assert.equal((await call('other','/api/drafts?after=00000000-0000-4000-8000-000000000000')).data.drafts.length,0);
 const before=calls;for(const invalid of [{phone:'not-a-phone'},{name:'bad\nname'},{description:'x'.repeat(1001)},{phone:'1'.repeat(31)},{category:'other'},{owner:'injected'}])assert.equal((await call('owner','/api/drafts','POST',{...input,...invalid})).status,400);assert.equal(calls,before);
 assert.equal((await call('owner','/api/drafts','POST',input,{origin:'https://evil.example.test'})).status,401);
 const created=await call('owner','/api/drafts','POST',input);assert.equal(created.status,201);const place=created.data.draft.id;
 const ownerRows=await call('owner','/api/drafts');assert.equal(ownerRows.data.drafts[0].name,'مكان تجريبي');assert.equal(ownerRows.data.drafts[0].phone,input.phone);assert.equal((await call('other','/api/drafts')).data.drafts.length,0);
 assert.equal((await call('other',`/api/drafts/${place}`,'PATCH',input)).status,403);assert.equal((await call('other',`/api/drafts/${place}`,'DELETE')).status,403);
 const sent=await call('owner','/api/submissions','POST',{draftId:place});assert.equal(sent.status,201);const submission=sent.data.submission.id;
 assert.equal((await call('owner','/api/submissions','POST',{draftId:place})).status,409);assert.equal((await call('owner',`/api/drafts/${place}`,'DELETE')).status,409);
 assert.equal((await call('owner','/api/review')).status,403);const review=await call('reviewer','/api/review');assert.equal(review.status,200);assert.equal(review.data.submissions[0].phone,input.phone);
 assert.equal((await call('reviewer',`/api/review/${submission}`,'PATCH',{decision:'rejected',note:' '})).status,400);
 assert.equal((await call('reviewer',`/api/review/${submission}`,'PATCH',{decision:'rejected',note:'أضف تفاصيل'})).status,200);
 const history=await call('owner','/api/submissions');assert.equal(history.data.submissions[0].decision_note,'أضف تفاصيل');assert.equal((await call('other','/api/submissions')).data.submissions.length,0);
 assert.equal((await call('owner',`/api/drafts/${place}`,'PATCH',{...input,name:'نسخة للمراجعة'})).status,200);
 const second=await call('owner','/api/submissions','POST',{draftId:place});assert.equal(second.status,201);
 assert.equal((await call('owner',`/api/drafts/${place}`,'PATCH',{...input,name:'تعديل غير منشور'})).status,200);
 assert.equal((await call('owner',`/api/review/${second.data.submission.id}`,'PATCH',{decision:'approved',note:''})).status,403);
 assert.equal((await call('reviewer',`/api/review/${second.data.submission.id}`,'PATCH',{decision:'approved',note:''})).status,200);
 assert.equal((await db.query("select published->>'name' as name from app.places where id=$1",[place])).rows[0].name,'نسخة للمراجعة');
 assert.equal((await call('owner',`/api/drafts/${place}`,'DELETE')).status,200);assert.equal((await call('owner','/api/submissions')).data.submissions.length,0);
 assert.equal((await db.query('select count(*)::int as n from app.submissions where place_id=$1',[place])).rows[0].n,2);
 const {chromium}=require('playwright-core');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{for(const width of [320,390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});await context.addCookies([{name:'__Host-yn-stage',value:cookies.owner.split('=')[1],domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
  let loseResponse=false;const page=await context.newPage();await page.route('**/api/**',async route=>{if(route.request().method()==='GET')return route.continue();const response=await route.fetch({headers:{...route.request().headers(),origin:'https://staging.example.test'}});if(loseResponse){loseResponse=false;assert(response.ok());return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'lost response'})})}await route.fulfill({response})});page.on('dialog',dialog=>dialog.accept());await page.goto(`http://127.0.0.1:${port}/owner`);await page.getByRole('heading',{name:'مسودة جديدة'}).waitFor();
  if(width===320){
   await page.goto(`http://127.0.0.1:${port}/admin`);await page.getByText('غير مصرح أو المكان غير متاح').waitFor();
   assert.equal(await page.getByRole('heading',{name:'معاينة ملف CSV التجريبية'}).count(),0);
   await page.goto(`http://127.0.0.1:${port}/owner`);await page.getByRole('heading',{name:'مسودة جديدة'}).waitFor();
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`owner ${width} overflow`);fs.mkdirSync(`docs/visual-checks/observed-journey-preview/${width}`,{recursive:true});await page.screenshot({path:`docs/visual-checks/observed-journey-preview/${width}/owner.jpg`,fullPage:true});
  await page.getByLabel('اسم المكان').fill(`مكان ${width}`);await page.getByLabel('رقم الهاتف').fill('01012345678');if(width===320)loseResponse=true;await page.getByRole('button',{name:'حفظ المسودة'}).click();if(width===320){await page.getByText('تعذّر التأكد من نتيجة العملية؛ قد تكون اتسجلت. حدّث القائمة وتحقق قبل المحاولة مرة تانية.').waitFor();await page.reload()}else await page.getByText('تم حفظ المسودة. لم تُرسل للمراجعة بعد.').waitFor();await page.getByRole('heading',{name:`مكان ${width}`}).waitFor();await page.locator('article').filter({has:page.getByRole('heading',{name:`مكان ${width}`})}).getByRole('button',{name:'إرسال للمراجعة'}).click();await page.getByText('تم إرسال النسخة للمراجعة.').waitFor();
  await context.clearCookies();await context.addCookies([{name:'__Host-yn-stage',value:cookies.reviewer.split('=')[1],domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);await page.goto(`http://127.0.0.1:${port}/admin`);await page.getByRole('heading',{name:`مكان ${width}`}).waitFor();
  await page.getByRole('heading',{name:'معاينة ملف CSV التجريبية'}).waitFor();
  if(width===320){
   const requests=[];page.on('request',request=>requests.push({url:request.url(),body:request.postData()||''}));
   await page.getByLabel('اختر ملف CSV').setInputFiles({name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from('name,category,address,phone,hours,description\nمقهى مخصص للتجربة,cafe,عنوان,+٢٠١٢٣,كل يوم,وصف\n')});
   await page.getByText('مقهى مخصص للتجربة',{exact:true}).waitFor();await page.getByText('الملف: fixture.csv — 1 صالح، 0 به أخطاء.').waitFor();
   assert(!requests.some(r=>(r.url+r.body).includes('مقهى مخصص للتجربة')),'CSV fixture escaped the browser');
   assert.equal(await page.getByRole('button',{name:/استيراد|حفظ الملف/}).count(),0);
  }
  assert(await page.getByText('الهاتف: 01012345678').count());assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`admin ${width} overflow`);await page.screenshot({path:`docs/visual-checks/observed-journey-preview/${width}/admin.jpg`,fullPage:true});
  await page.getByLabel('الملاحظة (مطلوبة عند الرفض)').fill('تعديل مطلوب');if(width===320)loseResponse=true;await page.getByRole('button',{name:'رفض تجريبي'}).click();if(width===320){await page.getByText('تعذّر التأكد من القرار؛ قد يكون اتسجل. حدّث القائمة وتحقق قبل المحاولة مرة تانية.').waitFor();await page.getByRole('button',{name:'تحديث'}).click();await page.getByText('لا توجد طلبات متاحة للمراجعة الآن.').waitFor()}else await page.getByText('اتسجل القرار التجريبي.').waitFor();
  await context.clearCookies();await context.addCookies([{name:'__Host-yn-stage',value:cookies.owner.split('=')[1],domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);await page.goto(`http://127.0.0.1:${port}/owner`);await page.getByText('ملاحظة المراجع: تعديل مطلوب').last().waitFor();
  if(width===320){
   // Simulate a full first page: the UI must not imply that the list is complete.
   const makeId=i=>`30000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
   const sampleDraft=i=>({id:makeId(i),name:`مسودة ${i}`,category:'cafe',address:'',phone:'',hours:'',description:''});
   const sampleSubmission=i=>({id:makeId(i),place_id:place,name:`طلب ${i}`,status:'pending',decision_note:'',submitted_at:'2026-01-01T00:00:00Z'});
   await page.route('**/api/drafts**',route=>route.fulfill({json:{drafts:new URL(route.request().url()).searchParams.has('after')?[sampleDraft(100)]:Array.from({length:100},(_,i)=>sampleDraft(i))}}));
   await page.route('**/api/submissions**',route=>route.fulfill({json:{submissions:new URL(route.request().url()).searchParams.has('before_id')?[sampleSubmission(100)]:Array.from({length:100},(_,i)=>sampleSubmission(i))}}));
   await page.reload();await page.getByRole('button',{name:'مسودات تالية'}).click();await page.getByRole('heading',{name:'مسودة 100',exact:true}).waitFor();await page.getByRole('button',{name:'أول صفحة مسودات'}).click();await page.getByRole('heading',{name:'مسودة 0',exact:true}).waitFor();
   await page.getByRole('button',{name:'طلبات تالية',exact:true}).click();await page.getByRole('heading',{name:'طلب 100',exact:true}).waitFor();await page.getByRole('button',{name:'أول صفحة طلبات'}).click();await page.getByRole('heading',{name:'طلب 0',exact:true}).waitFor();
   await context.clearCookies();await context.addCookies([{name:'__Host-yn-stage',value:cookies.reviewer.split('=')[1],domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
   const sampleReview=i=>({id:makeId(i),place_id:place,name:`طلب مراجعة ${i}`,category:'cafe',address:'',phone:'',hours:'',description:'',submitted_at:'2026-01-01T00:00:00Z'});
   await page.route('**/api/review**',route=>route.fulfill({json:{submissions:new URL(route.request().url()).searchParams.has('after')?[sampleReview(100)]:Array.from({length:100},(_,i)=>sampleReview(i))}}));
   await page.goto(`http://127.0.0.1:${port}/admin`);await page.getByRole('button',{name:'طلبات مراجعة تالية'}).click();await page.getByRole('heading',{name:'طلب مراجعة 100',exact:true}).waitFor();await page.getByRole('button',{name:'أول صفحة مراجعة'}).click();await page.getByRole('heading',{name:'طلب مراجعة 0',exact:true}).waitFor();
  }
  await context.close();
 }}finally{await browser.close()}
 // Exercise real pagination queries against disposable PGlite, including tied timestamps.
 await db.query("insert into app.places(id,owner_id,name,category) select ('30000000-0000-4000-8000-'||lpad(g::text,12,'0'))::uuid,$1,'pagination fixture','cafe' from generate_series(1,101) g",[owner]);
 await db.query("insert into app.submissions(id,place_id,snapshot,created_at) select ('40000000-0000-4000-8000-'||lpad(g::text,12,'0'))::uuid,('30000000-0000-4000-8000-'||lpad(g::text,12,'0'))::uuid,jsonb_build_object('name','pagination fixture','category','cafe','address','','phone','','hours','','description',''),'2026-01-01T00:00:00Z'::timestamptz from generate_series(1,101) g");
 const firstPlaces=(await call('owner','/api/drafts')).data.drafts;assert.equal(firstPlaces.length,100);
 const secondPlaces=(await call('owner','/api/drafts?'+new URLSearchParams({after:firstPlaces.at(-1).id}))).data.drafts;assert(secondPlaces.length>=1);assert(!secondPlaces.some(x=>firstPlaces.some(y=>y.id===x.id)));
 const firstHistory=(await call('owner','/api/submissions')).data.submissions;assert.equal(firstHistory.length,100);const lastHistory=firstHistory.at(-1);
 const secondHistoryResult=await call('owner','/api/submissions?'+new URLSearchParams({before_id:lastHistory.id,before_at:lastHistory.submitted_at}));assert.equal(secondHistoryResult.status,200);const secondHistory=secondHistoryResult.data.submissions;assert(secondHistory.length>=1);assert(!secondHistory.some(x=>firstHistory.some(y=>y.id===x.id)));
 const firstReview=(await call('reviewer','/api/review')).data.submissions;assert.equal(firstReview.length,100);const secondReview=(await call('reviewer','/api/review?'+new URLSearchParams({after:firstReview.at(-1).id}))).data.submissions;assert(secondReview.length>=1);assert(!secondReview.some(x=>firstReview.some(y=>y.id===x.id)));
 assert.equal((await call('other','/api/drafts?'+new URLSearchParams({after:firstPlaces.at(-1).id}))).data.drafts.length,0);
 assert.equal((await call('other','/api/submissions?'+new URLSearchParams({before_id:lastHistory.id,before_at:lastHistory.submitted_at}))).data.submissions.length,0);
 // Auth provider is deliberately fake and still recognizes the old token.
 // The database gate must nevertheless reject the session after password change.
 await db.query('update auth.users set encrypted_password=$1 where id=$2',['fixture-password-changed',owner]);
 assert.equal((await call('owner','/api/drafts')).status,403);
 assert.equal((await call('other','/api/drafts')).status,200);
 const started=(await db.query('select clock_timestamp()::text as t')).rows[0].t;
 const freshSid=crypto.randomUUID();await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[freshSid,owner]);
 users.freshOwner=owner;sessionIds.freshOwner=freshSid;const freshHandle=crypto.randomBytes(32).toString('base64url');cookies.freshOwner='__Host-yn-stage='+freshHandle;
 await db.query("insert into app_private.staging_sessions values($1,$2,$3,now()+interval '10 minutes')",[crypto.createHash('sha256').update(freshHandle).digest('hex'),'freshOwner',owner]);
 assert.equal((await call('freshOwner','/api/drafts')).status,403);
 // Trusted-fixture finalizer, not a real password or provider verification.
 assert.equal((await db.query('select app.experimental_finalize_password($1,$2,$3::timestamptz,1) as ok',[owner,freshSid,started])).rows[0].ok,true);
 assert.equal((await call('freshOwner','/api/drafts')).status,200);
 assert.equal((await call('owner','/api/drafts')).status,403);
 console.log('Six-field preview HTTP journey passed against fake Auth/PostgREST and disposable PGlite; not real Supabase.');
 }finally{if(app){app.kill('SIGTERM');await Promise.race([new Promise(ok=>app.once('exit',ok)),new Promise(ok=>setTimeout(ok,2000))])}for(const s of sockets)s.destroy();await close(proxy);await close(auth);if(socket)await socket.stop();if(db)await db.close();fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
