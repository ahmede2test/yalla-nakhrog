'use strict';
// Browser test against a local preview-gated Next app; Auth/reviewer are mocked.
// Tests do not prove real reviewer permissions or Vercel behavior.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.CSV_UI_BASE||'http://127.0.0.1:3028';
const header='name,category,address,phone,hours,description\n';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});const requests=[],pageErrors=[];
  page.on('request',request=>requests.push({url:request.url(),body:request.postData()||''}));page.on('pageerror',error=>pageErrors.push(String(error)));
  await page.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:true}}));
  await page.route('**/api/review',r=>r.fulfill({json:{submissions:[]}}));
  await page.goto(base+'/admin');await page.getByRole('heading',{name:'معاينة ملف CSV التجريبية'}).waitFor();
  const downloadPromise=page.waitForEvent('download');await page.getByRole('link',{name:'تنزيل قالب CSV الفارغ'}).click();const download=await downloadPromise;
  assert.equal(download.suggestedFilename(),'yalla-nakhrog-places-template.csv');assert.equal(fs.readFileSync(await download.path(),'utf8'),header);
  const input=page.getByLabel('اختر ملف CSV');
  await input.setInputFiles({name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from(header+'مقهى تجريبي,cafe,عنوان اختبار,+٢٠١٢٣,يوميًا,وصف تجريبي\n')});
  await page.getByText('مقهى تجريبي',{exact:true}).waitFor();await page.getByText('الملف: fixture.csv — 1 صالح، 0 به أخطاء.').waitFor();
  assert.equal(await page.getByRole('button',{name:/حفظ|استيراد/}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const dir=`docs/visual-checks/csv-review-preview/${width}`;fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:`${dir}/preview-mock.jpg`,fullPage:true});
  await input.setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from(header+'مقهى,cafe,,,,\n,wrong,,,,\n')});
  await page.getByText('السطر 3 · يحتاج تصحيحًا').waitFor();await page.getByText('تحقق من: الاسم، التصنيف.').waitFor();
  assert.equal(await page.getByText('مقهى تجريبي',{exact:true}).count(),0);
  await input.setInputFiles({name:'columns.csv',mimeType:'text/csv',buffer:Buffer.from(header+'مكان أول,cafe,,,,\nمكان,cafe,,,,,زيادة\n,,,,,\nمكان آخر,cafe,,,,\n')});
  await page.getByText('الملف: columns.csv — 2 صالح، 2 به أخطاء.').waitFor();
  await page.getByText('السطر 3 · يحتاج تصحيحًا').waitFor();await page.getByText('تحقق من: عدد الأعمدة.').waitFor();
  await page.getByText('السطر 4 · يحتاج تصحيحًا').waitFor();await page.getByText('تحقق من: الاسم، التصنيف.').waitFor();
  await page.screenshot({path:`${dir}/column-errors-mock.jpg`,fullPage:true});

  await input.setInputFiles({name:'markup.csv',mimeType:'text/csv',buffer:Buffer.from(header+'<img src=x onerror=alert(1)>,cafe,,,,\n')});
  await page.getByText('<img src=x onerror=alert(1)>',{exact:true}).waitFor();assert.equal(await page.locator('.csv-preview-row img').count(),0);
  await input.setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from([0xff])});await page.getByText(/تعذّرت قراءة الملف/).waitFor();
  await input.setInputFiles({name:'huge.csv',mimeType:'text/csv',buffer:Buffer.alloc(1024*1024+1)});await page.getByText('الملف أكبر من ١ ميجابايت.').waitFor();
  assert(!requests.some(r=>(r.url+r.body).includes('مقهى تجريبي')),'file content left the browser');assert.deepEqual(pageErrors,[]);
  await page.close();console.log(`CSV local preview mocked reviewer ${width} passed`);
 }
 const unauthorized=await browser.newPage();await unauthorized.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:true}}));await unauthorized.route('**/api/review',r=>r.fulfill({status:403,json:{error:'غير مصرح'}}));
 await unauthorized.goto(base+'/admin');await unauthorized.getByText('غير مصرح',{exact:true}).waitFor();assert.equal(await unauthorized.getByRole('heading',{name:'معاينة ملف CSV التجريبية'}).count(),0);await unauthorized.close();
 let allowed=true;const revoked=await browser.newPage();await revoked.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:true}}));
 await revoked.route('**/api/review',r=>allowed?r.fulfill({json:{submissions:[{id:'fixture',name:'طلب اختبار',category:'cafe',address:'',description:'',hours:'',latitude:null,longitude:null}]}}):r.fulfill({status:403,json:{error:'غير مصرح'}}));
 await revoked.goto(base+'/admin');await revoked.getByRole('heading',{name:'معاينة ملف CSV التجريبية'}).waitFor();await revoked.getByRole('heading',{name:'طلب اختبار'}).waitFor();allowed=false;await revoked.getByRole('button',{name:'تحديث'}).click();await revoked.getByText('غير مصرح',{exact:true}).waitFor();
 assert.equal(await revoked.getByRole('heading',{name:'معاينة ملف CSV التجريبية'}).count(),0);assert.equal(await revoked.getByRole('heading',{name:'طلب اختبار'}).count(),0);await revoked.close();
 console.log('Unauthorized and revoked mocked reviewers cannot see preview or stale queue; no real Auth tested.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
