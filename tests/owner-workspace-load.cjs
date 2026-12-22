// Local browser test: all API responses are mocked, not a real account or Supabase.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{
  for(const mode of ['session-error','data-error','signed-out','success']){
   const page=await browser.newPage();
   await page.route('**/api/staging/session',r=>mode==='session-error'?r.fulfill({status:503,json:{error:'unavailable'}}):r.fulfill({json:{authenticated:mode!=='signed-out'}}));
   await page.route('**/api/drafts',r=>mode==='data-error'?r.fulfill({status:503,json:{error:'unavailable'}}):r.fulfill({json:{drafts:[]}}));
   await page.route('**/api/submissions',r=>r.fulfill({json:{submissions:[]}}));
   await page.route('**/api/owner-publications',r=>r.fulfill({json:{publications:[]}}));
   await page.goto('http://127.0.0.1:3024/add-place/form');
   if(mode.endsWith('error')){
    await page.getByRole('heading',{name:'تعذّر تحميل مساحة صاحب المكان'}).waitFor();
    assert.equal(await page.getByRole('heading',{name:'سجّل دخولك أولًا'}).count(),0);
    assert.equal(await page.getByText('لسه مفيش مسودات محفوظة.').count(),0);
    assert.equal(await page.getByRole('button',{name:'إعادة المحاولة'}).count(),1);
   }else if(mode==='signed-out')await page.getByRole('heading',{name:'سجّل دخولك أولًا'}).waitFor();
   else await page.getByText('لسه مفيش مسودات محفوظة.').waitFor();
   await page.close();
  }
  console.log('Owner load failure, signed-out and success states passed (mock APIs only).');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
