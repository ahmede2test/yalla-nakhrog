'use strict';
// Local build, mocked configuration only. Does not contact Supabase or Vercel.
const assert=require('node:assert/strict'),net=require('node:net'),fs=require('node:fs');
const {spawn}=require('node:child_process'),{chromium}=require('playwright-core');
async function start(connected){
 const reserve=net.createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
 const env={...process.env,NODE_ENV:'production',VERCEL_ENV:'preview',CLOSED_BETA_JOURNEY_ENABLED:connected?'true':'false',DRAFT_API_ENABLED:'true',REVIEW_API_ENABLED:'true',SUPABASE_URL:'https://fixture.invalid',SUPABASE_PUBLISHABLE_KEY:'fixture',DATABASE_URL:'postgresql://fixture@127.0.0.1:1/fixture'};
 const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{env,stdio:['ignore','pipe','pipe']});let output='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>output+=x);
 await new Promise((ok,fail)=>{const timer=setTimeout(()=>fail(Error('server startup timeout '+output)),30000);child.stdout.on('data',x=>{if(String(x).includes('Ready')){clearTimeout(timer);ok()}});child.once('exit',code=>{clearTimeout(timer);fail(Error('server exited '+code+' '+output))})});return {child,base:`http://127.0.0.1:${port}`};
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});try{
 for(const connected of [true,false]){const {child,base}=await start(connected);try{
  for(const width of [320,390,768,1440]){const page=await browser.newPage({viewport:{width,height:900}});
   await page.goto(base+'/add-place');
   const expected=connected?'نسخة تجريبية: لا تدخل بيانات حقيقية. قد تُحفظ مسودة الاختبار وتُرسل للمراجعة في بيئة الاختبار.':'مثال توضيحي فقط: لا تدخل بيانات حقيقية، ولن يُرسل أو يُنشر أي طلب.';
   await page.getByText(expected,{exact:true}).waitFor();assert.equal(await page.locator('a[href="/add-place/form"]').count(),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(connected){const dir=`docs/visual-checks/add-place-preview-state/${width}`;fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:`${dir}/preview.jpg`,fullPage:true})}await page.close();
  }
  console.log(`Local add-place ${connected?'connected preview configuration':'demo configuration'}: message and link passed at 320/390/768/1440`);
 }finally{child.kill('SIGTERM');await new Promise(r=>child.once('exit',r))}}
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
