// Local Chromium smoke test; requires a separately started Next server at PORT.
// Uses an isolated temporary browser context, not a user's real browser.
const {chromium}=require('playwright-core');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});const context=await browser.newContext();try{
 const base=`http://127.0.0.1:${process.env.PORT||3017}`,page=await context.newPage();await page.goto(base,{waitUntil:'networkidle'});
 for(const path of ['/','/about','/account','/explore']){await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.equal(await page.getByText('تثبيت الموقع على الشاشة الرئيسية').count(),0);assert.equal(await page.locator('.pwa-help').count(),0)}
 const promptNotIntercepted=await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});window.dispatchEvent(event);return !event.defaultPrevented});assert.equal(promptNotIntercepted,true);
const manifestResponse=await page.request.get(base+'/manifest.webmanifest');assert.equal(manifestResponse.status(),200);const manifest=await manifestResponse.json();assert.equal(manifest.display,'standalone');assert(manifest.icons.some(icon=>icon.sizes==='192x192'));assert(manifest.icons.some(icon=>icon.sizes==='512x512'));for(const icon of manifest.icons)assert.equal((await page.request.get(base+icon.src)).status(),200);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready});await context.setOffline(true);await page.goto(base+'/about',{waitUntil:'domcontentloaded'});assert.match(await page.locator('body').innerText(),/الاتصال مش متاح/);console.log('PWA local Chromium: install banner absent, native event not intercepted, manifest/icons and offline fallback passed. Real device installation not tested.');
 }finally{await context.close();await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
