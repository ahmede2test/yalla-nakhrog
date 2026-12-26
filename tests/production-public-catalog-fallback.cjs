'use strict';
// Local Next production build/runtime only. No deployment, real data, Auth or
// Supabase connection. Exercises the fail-closed display and preview regression.
const {spawn}=require('node:child_process'),net=require('node:net'),assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright-core');
async function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})})}
async function run(mode,browser){const port=await freePort(),env={...process.env,NODE_ENV:'production',CLOSED_BETA_JOURNEY_ENABLED:'true',OWNER_PUBLICATION_PROTOTYPE_ENABLED:'true',REVIEWED_CATALOG_ONLY:'true',DATABASE_URL:'',SUPABASE_URL:'',SUPABASE_PUBLISHABLE_KEY:''};
 if(mode==='unconfigured')delete env.VERCEL_ENV;else env.VERCEL_ENV=mode;
 const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env,stdio:['ignore','pipe','pipe']});let logs='';child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
 try{const base=`http://127.0.0.1:${port}`;let ready=false;for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error('server exited '+logs);try{if((await fetch(base)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}assert(ready,'server not ready '+logs);
  const page=await browser.newPage({viewport:{width:390,height:900}});
  if(mode==='preview'){
   await page.goto(base);await page.getByText('سفرة وونس',{exact:true}).first().waitFor();assert.equal((await fetch(base+'/place/1')).status,200);
   await page.goto(base+'/explore');await page.getByText('سفرة وونس',{exact:true}).first().waitFor();
  }else{
   for(const path of ['/','/explore','/favorites']){
    const response=await page.goto(base+path);assert.equal(response.status(),200);
    assert.equal(await page.getByText('سفرة وونس',{exact:true}).count(),0);assert.equal(await page.locator('a[href^="/place/"]').count(),0);
    assert(!((await response.text()).includes('سفرة وونس')),'mock place leaked in server response');
    if(path!=='/favorites')await page.getByText('الدليل تحت التجهيز',{exact:true}).first().waitFor();
    if(path==='/'){const heroBg=await page.locator('.hero-photo').evaluate(el=>getComputedStyle(el).backgroundImage);assert.notEqual(heroBg,'none');assert.match(heroBg,/hero-local/);}
   }
   assert.equal((await fetch(base+'/place/1')).status,404);
   assert.equal((await fetch(base+'/api/reviewed-places/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa')).status,503);
   if(mode==='production')for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:900});for(const [path,name] of [['/','home'],['/explore','explore']]){await page.goto(base+path);await page.getByText('الدليل تحت التجهيز',{exact:true}).first().waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${name} ${width} overflow`);const dir=`docs/visual-checks/production-catalog-fallback/${width}`;fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:`${dir}/${name}.jpg`,fullPage:true})}
   }
  }
  await page.close();console.log(`Local production runtime: ${mode} catalog fallback passed`);
 }finally{child.kill('SIGTERM');await new Promise(r=>child.once('exit',r))}}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});try{for(const mode of ['production','unconfigured','preview'])await run(mode,browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
