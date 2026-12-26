'use strict';
// Local production-mode and feature-disabled simulations, with mock browser Auth.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});try{
 for(const [url,label] of [['http://127.0.0.1:3029','production-mode'],['http://127.0.0.1:3030','preview-disabled']]){
  const page=await browser.newPage();await page.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:true}}));await page.route('**/api/review',r=>r.fulfill({json:{submissions:[]}}));
  await page.goto(url+'/admin');if(label==='preview-disabled')await page.getByRole('heading',{name:'قائمة المراجعة'}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'معاينة ملف CSV التجريبية'}).count(),0,label);assert.equal(await page.getByLabel('اختر ملف CSV').count(),0,label);
  await page.close();console.log(`CSV UI hidden: ${label}`);
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
