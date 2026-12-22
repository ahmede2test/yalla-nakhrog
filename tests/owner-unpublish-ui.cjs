// Browser UI test with mock HTTP responses; no remote data is changed.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage();let unpublished=false;
  await page.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:true}}));
  await page.route('**/api/drafts',r=>r.fulfill({json:{drafts:[]}}));
  await page.route('**/api/submissions',r=>r.fulfill({json:{submissions:[]}}));
  await page.route('**/api/owner-publications',r=>unpublished?r.fulfill({status:503,json:{error:'unavailable'}}):r.fulfill({json:{publications:[{id:'20000000-0000-4000-8000-000000000001',name:'مكان تجريبي',visible:true}]}}));
  await page.route('**/api/owner-publications/*',r=>{unpublished=true;return r.fulfill({json:{unpublished:true}})});
  page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:3024/add-place/form');
  await page.getByRole('button',{name:'إلغاء النشر'}).click();
  await page.getByRole('alert').getByText('تم إلغاء النشر، لكن تعذّر تحديث القائمة. حدّث الصفحة.').waitFor();
  assert.equal(unpublished,true);
  console.log('Unpublish success with failed refresh is reported accurately (mock APIs only).');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
