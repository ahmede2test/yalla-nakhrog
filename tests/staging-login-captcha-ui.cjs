'use strict';
// Browser fixtures only: mock Turnstile script and session API. No real provider,
// CAPTCHA, database, security assessment, production or Vercel involved.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.LOGIN_CAPTCHA_UI_BASE||'http://127.0.0.1:3034';
const fakeScript=`window.turnstile={render:function(el,opt){let button=document.createElement('button');button.type='button';button.textContent='حل التحقق الوهمي';button.onclick=function(){opt.callback('fixture-login-captcha')};el.appendChild(button);window.expireFixture=function(){opt['expired-callback']()};return 'fake-widget'},remove:function(){}};`;
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}}),requests=[];
  await page.route('https://challenges.cloudflare.com/**',r=>r.fulfill({contentType:'text/javascript',body:fakeScript}));
  await page.route('**/api/staging/session',r=>{if(r.request().method()==='GET')return r.fulfill({json:{authenticated:false}});requests.push(r.request().postDataJSON());return r.fulfill({status:401,json:{error:'تعذّر تسجيل الدخول'}})});
  await page.goto(base+'/account');const submit=page.locator('button.account-submit');await page.getByRole('button',{name:'حل التحقق الوهمي'}).waitFor();assert(await submit.isDisabled());
  await page.getByLabel('البريد الإلكتروني').fill('fixture@example.test');await page.getByLabel('كلمة السر',{exact:true}).fill('fixture-only');
  await page.getByRole('button',{name:'حل التحقق الوهمي'}).click();assert(await submit.isEnabled());await page.evaluate(()=>window.expireFixture());assert(await submit.isDisabled());
  await page.getByRole('button',{name:'حل التحقق الوهمي'}).click();assert(await submit.isEnabled());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const dir=`docs/visual-checks/staging-login-captcha/${width}`;fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:`${dir}/fake-widget.jpg`,fullPage:true});
  await submit.click();await page.getByText('تعذّر تسجيل الدخول',{exact:true}).waitFor();assert.deepEqual(requests,[{email:'fixture@example.test',password:'fixture-only',captchaToken:'fixture-login-captcha'}]);
  await page.getByRole('button',{name:'حل التحقق الوهمي'}).waitFor();assert(await submit.isDisabled());
  // Switching between signup and login must replace the one-use fixture widget.
  await page.getByRole('button',{name:'حساب جديد'}).click();await page.getByRole('button',{name:'حل التحقق الوهمي'}).click();await page.getByRole('button',{name:'تسجيل الدخول',exact:true}).first().click();assert(await submit.isDisabled());
  await page.getByRole('button',{name:'حل التحقق الوهمي'}).click();assert(await submit.isEnabled());await page.close();console.log(`Preview mocked login CAPTCHA UI ${width} passed`);
 }
 for(const path of ['/admin','/review-test','/editorial-test']){const page=await browser.newPage();await page.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:false}}));await page.goto(base+path);await page.getByRole('link',{name:'صفحة الحساب'}).waitFor();assert.equal(await page.locator('.review-login input').count(),0);await page.close()}
 console.log('Preview reviewer/editor login points to account when CAPTCHA is required; mocked session only.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
