// Browser simulation only. Does not verify Cloudflare or real Supabase enforcement.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});try{for(const width of [320,390,768,1440]){const page=await browser.newPage({viewport:{width,height:900}});try{
 await page.route('https://challenges.cloudflare.com/**',r=>r.fulfill({status:200,contentType:'text/javascript',body:"window.turnstile={render:(el,opts)=>{el.textContent='CAPTCHA test placeholder';window.fixtureCaptcha=opts;return 'widget'},remove:()=>{}}"}));
 await page.route('**/api/staging/session',r=>r.fulfill({json:{authenticated:false}}));let sent=0;
 await page.route('**/api/account/register',r=>{sent++;assert.equal(r.request().postDataJSON().captchaToken,'fixture-captcha-token');return r.fulfill({status:202,json:{message:'تم إرسال الطلب التجريبي'}})});
 await page.goto('http://127.0.0.1:3031/account');await page.getByRole('button',{name:'حساب جديد'}).click();await page.getByText('CAPTCHA test placeholder').waitFor();
 await page.getByLabel('البريد الإلكتروني').fill('user@example.test');await page.getByLabel('كلمة السر',{exact:true}).fill('fixture-password-123');await page.getByLabel('تأكيد كلمة السر').fill('fixture-password-123');
 const submit=page.getByRole('button',{name:'إنشاء حساب',exact:true});assert.equal(await submit.isDisabled(),true);assert.equal(sent,0);
 await page.evaluate(()=>window.fixtureCaptcha.callback('fixture-captcha-token'));assert.equal(await submit.isEnabled(),true);await submit.click();await page.getByText('تم إرسال الطلب التجريبي').waitFor();assert.equal(sent,1);await page.getByText('CAPTCHA test placeholder').waitFor();assert.equal(await submit.isDisabled(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);const dir=`docs/visual-checks/signup-captcha/${width}`;fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:`${dir}/signup-mock.jpg`,fullPage:true});console.log(`Signup CAPTCHA mock UI ${width} passed`);
 }finally{await page.close()}}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
