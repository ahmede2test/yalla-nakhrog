'use strict';
// Local Next dev UI test; both site session and password APIs are mocked.
// It does not verify real Auth, CAPTCHA, MFA, RLS or a Vercel deployment.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.LOCAL_PASSWORD_UI_BASE||'http://127.0.0.1:3032';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}}),calls=[];
  await page.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:true}}));
  await page.route('**/api/account/local-password-change',r=>{if(r.request().method()==='GET')return r.fulfill({json:{mustChange:true}});calls.push(r.request().postDataJSON());return r.fulfill({json:{message:'fixture success'}})});
  await page.goto(base+'/account');await page.getByRole('heading',{name:'حالة كلمة السر'}).waitFor();
  await page.getByText('يجب تغيير كلمة السر التجريبية قبل متابعة هذا الاختبار.').waitFor();assert.equal(await page.getByRole('link',{name:'انتقل إلى مساحة صاحب المكان'}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const dir=`docs/visual-checks/local-password-gate/${width}`;fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:`${dir}/required-mock.jpg`,fullPage:true});
  await page.getByLabel('كلمة السر الحالية').fill('fixture-current-password');await page.getByLabel('كلمة السر الجديدة',{exact:true}).fill('fixture-new-password');await page.getByLabel('تأكيد كلمة السر الجديدة').fill('fixture-other-password');
  await page.getByLabel('رمز الاختبار الأول').fill('fixture-captcha-one');await page.getByLabel('رمز الاختبار الثاني').fill('fixture-captcha-two');
  await page.getByRole('button',{name:'تغيير كلمة السر التجريبية'}).click();await page.getByText('كلمتا السر الجديدتان غير متطابقتين.').waitFor();assert.equal(calls.length,0);
  await page.getByLabel('تأكيد كلمة السر الجديدة').fill('fixture-new-password');await page.getByLabel('رمز الاختبار الثاني').fill('fixture-captcha-one');await page.getByRole('button',{name:'تغيير كلمة السر التجريبية'}).click();await page.getByText('أدخل رمزي اختبار مختلفين.').waitFor();assert.equal(calls.length,0);
  await page.getByLabel('رمز الاختبار الثاني').fill('fixture-captcha-two');await page.getByRole('button',{name:'تغيير كلمة السر التجريبية'}).click();await page.getByText('تم التغيير في الاختبار المحلي فقط. سجّل الدخول من جديد.').waitFor();
  assert.equal(calls.length,1);assert.deepEqual(calls[0],{currentPassword:'fixture-current-password',newPassword:'fixture-new-password',captchaTokens:['fixture-captcha-one','fixture-captcha-two']});
  assert.equal(await page.getByLabel('البريد الإلكتروني').count(),1);assert.equal(await page.getByLabel('كلمة السر الحالية').count(),0);await page.close();console.log(`Local password gate mocked UI ${width} passed`);
 }
 async function createPage(handler){const page=await browser.newPage();await page.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:true}}));await page.route('**/api/account/local-password-change',handler);await page.goto(base+'/account');return page}
 const failed=await createPage(r=>r.fulfill({status:503,json:{error:'fixture unavailable'}}));await failed.getByText('تعذّر التحقق من الحالة؛ الوصول للمساحة مخفي في هذا الاختبار.').waitFor();assert.equal(await failed.getByRole('link',{name:'انتقل إلى مساحة صاحب المكان'}).count(),0);await failed.close();
 const open=await createPage(r=>r.fulfill({json:{mustChange:false}}));await open.getByText('لا يلزم تغيير كلمة السر في الاختبار المحلي؛ الوصول لمساحة المالك لم يُربط بعد.').waitFor();assert.equal(await open.getByRole('link',{name:'انتقل إلى مساحة صاحب المكان'}).count(),0);assert.equal(await open.getByLabel('كلمة السر الحالية').count(),0);await open.close();
 const uncertain=await createPage(r=>r.request().method()==='GET'?r.fulfill({json:{mustChange:true}}):r.fulfill({status:503,json:{code:'CHANGE_UNCONFIRMED'}}));
 await uncertain.getByLabel('كلمة السر الحالية').fill('fixture-current-password');await uncertain.getByLabel('كلمة السر الجديدة',{exact:true}).fill('fixture-new-password');await uncertain.getByLabel('تأكيد كلمة السر الجديدة').fill('fixture-new-password');await uncertain.getByLabel('رمز الاختبار الأول').fill('fixture-captcha-one');await uncertain.getByLabel('رمز الاختبار الثاني').fill('fixture-captcha-two');await uncertain.getByRole('button',{name:'تغيير كلمة السر التجريبية'}).click();
 await uncertain.getByText('تعذّر التأكد من التغيير. لا تكرر المحاولة؛ تواصل مع المسؤول.').waitFor();assert.equal(await uncertain.getByLabel('كلمة السر الحالية').count(),0);await uncertain.close();
 console.log('Local password gate UI: failed gate, open gate and ambiguous response handled with mocked APIs.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
