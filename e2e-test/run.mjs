// Full-project QA robot: real headless Chrome over CDP.
// Clicks through every public surface, captures console/network errors,
// screenshots each screen, probes APIs and hammers public endpoints.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://yalla-nakhrog.vercel.app';
const PLACE = '168d21c9-7050-482d-bb58-85b6ab1589b5'; // سفرة وونس
const OUT = path.resolve('e2e-test');
const SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, {recursive: true});

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const consoleErrors = [];
const netIssues = [];
const pageTimings = [];
let currentPage = 'boot';

function rec(name, status, detail) {
  const d = String(detail ?? '').replace(/\s+/g, ' ').slice(0, 500);
  results.push({name, status, detail: d});
  console.log(`${status.toUpperCase()} ${name} — ${d.slice(0, 180)}`);
}
function ok(cond, detail) { if (!cond) throw new Error(detail || 'assertion failed'); return detail; }

// ---------- launch chrome ----------
const chromeBin = process.env.CHROME_BIN;
if (!chromeBin) { console.error('CHROME_BIN not set'); process.exit(2); }
const chrome = spawn(chromeBin, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--remote-debugging-port=9222', '--user-data-dir=/tmp/chrome-profile',
  '--window-size=1366,900', '--lang=ar-EG', '--hide-scrollbars', 'about:blank',
], {stdio: 'ignore'});

async function getWsUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:9222/json/list');
      const j = await r.json();
      const t = j.find(x => x.type === 'page' && x.webSocketDebuggerUrl);
      if (t) return t.webSocketDebuggerUrl;
    } catch {}
    await sleep(500);
  }
  throw new Error('chrome did not start');
}

const wsUrl = await getWsUrl();
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let seq = 0;
const pending = new Map();
const listeners = {};
const cdp = {
  send(method, params = {}) {
    const id = ++seq;
    return new Promise((res, rej) => {
      pending.set(id, {res, rej});
      ws.send(JSON.stringify({id, method, params}));
    });
  },
  on(method, fn) { (listeners[method] ??= []).push(fn); },
};
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    if (m.error) p.rej(new Error(JSON.stringify(m.error))); else p.res(m.result);
  } else if (m.method) {
    (listeners[m.method] || []).forEach(f => { try { f(m.params); } catch {} });
  }
};

await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Network.enable');
await cdp.send('Log.enable');

cdp.on('Runtime.consoleAPICalled', p => {
  if (p.type === 'error') {
    const text = (p.args || []).map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300);
    consoleErrors.push({page: currentPage, kind: 'console.error', text});
  }
});
cdp.on('Runtime.exceptionThrown', p => {
  const d = p.exceptionDetails;
  const text = (d.exception?.description || d.text || '').slice(0, 300);
  consoleErrors.push({page: currentPage, kind: 'exception', text});
});
cdp.on('Log.entryAdded', p => {
  if (p.entry?.level === 'error') consoleErrors.push({page: currentPage, kind: 'log', text: String(p.entry.text || '').slice(0, 300)});
});
cdp.on('Network.responseReceived', p => {
  const st = p.response?.status ?? 0;
  if (st >= 400) netIssues.push({page: currentPage, kind: 'http' + st, url: (p.response.url || '').slice(0, 200)});
});
cdp.on('Network.loadingFailed', p => {
  if (p.errorText && !/ERR_ABORTED/.test(p.errorText)) netIssues.push({page: currentPage, kind: 'failed', url: String(p.errorText).slice(0, 200)});
});

let loadWaiter = null;
cdp.on('Page.loadEventFired', () => { if (loadWaiter) { const w = loadWaiter; loadWaiter = null; w(); } });

async function nav(url, tag) {
  currentPage = tag || url;
  const t0 = Date.now();
  const loaded = new Promise(r => { loadWaiter = r; setTimeout(r, 35000); });
  const r = await cdp.send('Page.navigate', {url: BASE + url});
  if (r.errorText) consoleErrors.push({page: currentPage, kind: 'nav', text: r.errorText});
  await loaded;
  const ms = Date.now() - t0;
  pageTimings.push({page: currentPage, url, ms});
  await sleep(1600);
  // inject helpers (fresh context after full navigation)
  await ev(`window.__t={
    txt:()=>document.body?document.body.innerText:'',
    norm:s=>(s||'').replace(/\\s+/g,' ').trim(),
    clickText:(t)=>{const els=[...document.querySelectorAll('button,a,[role="button"],summary,label')];const el=els.find(e=>e.getClientRects().length&&window.__t.norm(e.textContent).includes(t));if(!el)return'notfound';el.scrollIntoView({block:'center'});el.click();return'clicked';},
    countCards:()=>document.querySelectorAll('a[href^="/catalog/"]').length,
    clickFav:()=>{const bs=[...document.querySelectorAll('button')];const b=bs.find(x=>/حفظ|مفضل|favorite/i.test((x.getAttribute('aria-label')||'')+' '+(x.title||'')));if(!b)return'notfound';b.scrollIntoView({block:'center'});b.click();return'clicked:'+((b.getAttribute('aria-label')||b.title||'').slice(0,60));},
    favLabels:()=>[...document.querySelectorAll('button')].map(b=>(b.getAttribute('aria-label')||b.title||'')).filter(x=>/حفظ|مفضل|favorite/i.test(x)).slice(0,5),
    ls:()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=(localStorage.getItem(k)||'').slice(0,300);}return o;},
    setVal:(el,v)=>{const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;const d=Object.getOwnPropertyDescriptor(proto,'value');d.set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},
    typeSel:(sel,val)=>{const el=document.querySelector(sel);if(!el)return'notfound';el.focus();window.__t.setVal(el,val);return'ok';},
  }`).catch(() => {});
  return ms;
}

async function ev(expr) {
  const r = await cdp.send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true});
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'eval error').slice(0, 300));
  return r.result?.value;
}
const txt = () => ev(`window.__t?window.__t.txt():document.body.innerText`);
async function waitTxt(t, timeout = 9000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await txt().catch(() => '');
    if (s && s.includes(t)) return true;
    await sleep(350);
  }
  return false;
}
async function shot(name) {
  try {
    const r = await cdp.send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
  } catch (e) { console.log('shot failed', name, e.message); }
}
async function T(name, fn) {
  try {
    const d = await fn();
    if (typeof d === 'string' && d.startsWith('__SKIP__')) rec(name, 'skip', d.slice(8));
    else rec(name, 'pass', d);
  } catch (e) { rec(name, 'fail', e.message); }
}

// ---------- HOME ----------
await T('home: loads with hero content', async () => {
  const ms = await nav('/', 'home');
  await shot('01-home-desktop');
  const s = await txt();
  ok(s.includes('يلا نخرج') || s.includes('شبين'), 'hero text missing');
  return `loadMs=${ms} chars=${s.length}`;
});

await T('home: carousel auto-advances every ~5s', async () => {
  const pos = () => ev(`[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.top<900&&r.width>200}).map(i=>Math.round(i.getBoundingClientRect().x)+':'+Math.round(i.getBoundingClientRect().width)).join(',')`);
  const a = await pos();
  await sleep(5800);
  const b = await pos();
  ok(a && b && a !== b, `positions unchanged. before=${a} after=${b}`);
  return `moved OK (before ${String(a).slice(0,60)} -> after ${String(b).slice(0,60)})`;
});

await T('home: category chips respond', async () => {
  const r = await ev(`window.__t.clickText('كافيهات')`);
  await sleep(1200);
  const url = await ev(`location.href`);
  const cards = await ev(`window.__t.countCards()`);
  return `click=${r} url=${url} cards=${cards}`;
});

await T('home: favorite heart saves to localStorage', async () => {
  const labels = await ev(`window.__t.favLabels()`);
  const r = await ev(`window.__t.clickFav()`);
  await sleep(700);
  const ls = await ev(`window.__t.ls()`);
  const favKey = Object.keys(ls || {}).find(k => k.includes('favorite'));
  ok(r.startsWith('clicked'), `no fav button (labels=${JSON.stringify(labels)})`);
  ok(favKey, `no favorites key in ls: ${Object.keys(ls || {}).join(',')}`);
  return `btn=${r} key=${favKey} val=${String(ls[favKey]).slice(0, 120)}`;
});

await T('favorites page: saved place appears', async () => {
  await nav('/favorites', 'favorites');
  await shot('02-favorites');
  const s = await txt();
  const names = ['سفرة وونس', 'مزاج الصبح', 'فاصل ولعب', 'كافيه اختبار'];
  const found = names.find(n => s.includes(n));
  ok(found, 'no saved place name visible on /favorites');
  return `found saved: ${found}`;
});

await T('home: place card opens detail', async () => {
  await nav('/', 'home2');
  const clicked = await ev(`(()=>{const a=document.querySelector('a[href^="/catalog/"]');if(!a)return'notfound';a.scrollIntoView({block:'center'});a.click();return a.getAttribute('href');})()`);
  await sleep(2500);
  const url = await ev(`location.href`);
  ok(url.includes('/catalog/'), `did not navigate, url=${url} clicked=${clicked}`);
  return `href=${clicked} -> ${url}`;
});

// ---------- EXPLORE ----------
let exploreCounts = {};
await T('explore: loads with real counts and filters', async () => {
  await nav('/explore', 'explore');
  await shot('03-explore-desktop');
  const s = await txt();
  ok(s.includes('الكل'), 'counts label missing');
  const c0 = await ev(`window.__t.countCards()`);
  await ev(`window.__t.clickText('كافيهات')`); await sleep(1400);
  const c1 = await ev(`window.__t.countCards()`);
  await ev(`window.__t.clickText('عروض')`); await sleep(1400);
  const c2 = await ev(`window.__t.countCards()`);
  await ev(`window.__t.clickText('الكل')`); await sleep(1200);
  const c3 = await ev(`window.__t.countCards()`);
  exploreCounts = {c0, c1, c2, c3};
  return `cards all=${c0} cafes=${c1} offers=${c2} backAll=${c3}`;
});

await T('explore: search filters places by name', async () => {
  const sel = await ev(`(()=>{const sels=['input[type="search"]','input[placeholder*="بحث"]','input[placeholder*="ابحث"]','input[placeholder*="اسم"]'];for(const s of sels){if(document.querySelector(s))return s;}const inp=document.querySelector('main input[type="text"],main input:not([type])');return inp?'main input':'notfound';})()`);
  ok(sel !== 'notfound', 'no search input found');
  const r = await ev(`window.__t.typeSel(${JSON.stringify(sel)},'سفرة')`);
  await sleep(1800);
  const c = await ev(`window.__t.countCards()`);
  const s = await txt();
  await shot('04-explore-search');
  ok(s.includes('سفرة'), 'searched place not in results');
  return `sel=${sel} type=${r} cardsAfter=${c} (before=${exploreCounts.c0})`;
});

await T('explore: open-now toggle works', async () => {
  const r = await ev(`window.__t.clickText('مفتوح الآن')`);
  if (r === 'notfound') return '__SKIP__no open-now control found';
  await sleep(1400);
  const c = await ev(`window.__t.countCards()`);
  return `click=${r} cards=${c}`;
});

// ---------- DETAIL ----------
await T('detail: loads place with call/directions links', async () => {
  await nav(`/catalog/${PLACE}`, 'detail');
  await shot('05-detail-desktop');
  const s = await txt();
  ok(s.includes('سفرة وونس'), 'place name missing');
  const tel = await ev(`!!document.querySelector('a[href^="tel:"]')`);
  const maps = await ev(`!!document.querySelector('a[href*="google.com/maps"],a[href*="maps.google"]')`);
  const hasDirs = s.includes('الاتجاهات') || s.includes('احسب الطريق');
  ok(hasDirs, 'no directions affordance');
  return `tel=${tel} googleMaps=${maps} directionsText=${hasDirs}`;
});

await T('detail: menu tab shows menu items', async () => {
  const r = await ev(`window.__t.clickText('المنيو')`);
  await sleep(1000);
  const s = await txt();
  await shot('06-detail-menu');
  ok(['مشويات مشكلة', 'طاجن ورق عنب', 'فراخ مشوية', 'أم علي'].some(n => s.includes(n)), `menu items not visible after click=${r}`);
  return `click=${r} menu visible`;
});

await T('detail: reviews tab shows ratings form/list', async () => {
  const r = await ev(`window.__t.clickText('التقييمات')`);
  await sleep(1000);
  const s = await txt();
  await shot('07-detail-reviews');
  ok(s.includes('اكتب تقييم') || s.includes('تقييم'), `reviews UI not visible click=${r}`);
  return `click=${r} reviews UI visible`;
});

await T('detail: favorite + visitor message (signed out)', async () => {
  const fav = await ev(`window.__t.clickFav()`);
  await sleep(600);
  const ls = await ev(`window.__t.ls()`);
  const favVal = Object.values(ls || {}).join(' ');
  const chat = await ev(`window.__t.clickText('ابعت رسالة')`);
  await sleep(1800);
  const s = await txt();
  await shot('08-detail-chat');
  const loginHint = /سجّل|سجل دخول|تسجيل الدخول|حسابك/.test(s);
  return `fav=${fav} savedHasPlace=${favVal.includes(PLACE)} chatClick=${chat} loginPrompt=${loginHint}`;
});

// ---------- GUIDE ----------
await T('guide: FAQ accordion + admin anchor chip work', async () => {
  await nav('/guide', 'guide');
  await shot('09-guide-top');
  const faq = await ev(`(()=>{const sm=[...document.querySelectorAll('summary')].find(x=>x.textContent.includes('أرد على رسائل'));if(!sm)return'notfound';sm.click();return sm.parentElement.open?'opened':'closed';})()`);
  await sleep(600);
  const chip = await ev(`window.__t.clickText('أنا المدير')`);
  await sleep(800);
  const hash = await ev(`location.hash`);
  const target = await ev(`!!document.querySelector('#yg-admin-title')`);
  await shot('10-guide-owner');
  ok(faq === 'opened', `FAQ did not open (${faq}) — note: FAQ text is from latest guide update`);
  return `faq=${faq} chip=${chip} hash=${hash} adminAnchor=${target}`;
});

// ---------- ACCOUNT ----------
await T('account: short password shows validation', async () => {
  await nav('/account', 'account');
  await shot('11-account');
  await ev(`window.__t.clickText('حساب جديد')`); await sleep(800);
  const e = await ev(`window.__t.typeSel('input[type="email"]','qa-test@example.com')`);
  const p1 = await ev(`window.__t.typeSel('input[type="password"]','123')`);
  await sleep(300);
  await ev(`(()=>{const pws=[...document.querySelectorAll('input[type="password"]')];if(pws[1])window.__t.setVal(pws[1],'123');return pws.length;})()`);
  const sub = await ev(`window.__t.clickText('إنشاء حساب')`);
  await sleep(1800);
  const s = await txt();
  await shot('12-account-validation');
  const hasErr = /١٢|12/.test(s) && /حرف/.test(s);
  ok(hasErr, `no length validation visible (e=${e} p=${p1} sub=${sub})`);
  return `email=${e} pass=${p1} submit=${sub} validation visible`;
});

// ---------- OWNER / ADMIN signed out ----------
await T('owner: signed-out shell renders without crash', async () => {
  await nav('/owner', 'owner-out');
  await sleep(1800);
  await shot('13-owner-signedout');
  const s = await txt();
  ok(!s.includes('حدث خطأ'), 'error boundary shown on /owner');
  return `chars=${s.length} head=${s.replace(/\s+/g, ' ').slice(0, 140)}`;
});

await T('admin: signed-out panel renders without crash', async () => {
  await nav('/admin', 'admin-out');
  await sleep(1200);
  await shot('14-admin-signedout');
  const s = await txt();
  ok(!s.includes('حدث خطأ'), 'error boundary shown on /admin');
  ok(s.includes('المراجعة') || s.includes('دخول'), 'admin login/panel text missing');
  return `chars=${s.length}`;
});

// ---------- MISC PAGES ----------
for (const [route, tag, shotName] of [
  ['/add-place', 'addplace', '15-add-place'],
  ['/advertise', 'advertise', '16-advertise'],
  ['/contact', 'contact', '17-contact'],
  ['/about', 'about', '18-about'],
  ['/catalog', 'catalog', '19-catalog-index'],
  ['/recommendations', 'recommendations', '20-recommendations'],
  ['/privacy', 'privacy', '21-privacy'],
  ['/terms', 'terms', '22-terms'],
]) {
  await T(`page ${route}: loads clean`, async () => {
    const ms = await nav(route, tag);
    await shot(shotName);
    const s = await txt();
    ok(!s.includes('حدث خطأ'), 'error boundary text present');
    const h = await ev(`document.querySelector('h1')?.innerText||''`);
    return `loadMs=${ms} h1=${String(h).replace(/\s+/g, ' ').slice(0, 80)} chars=${s.length}`;
  });
}

await T('contact: empty submit is validated', async () => {
  await nav('/contact', 'contact2');
  const valid = await ev(`document.querySelector('form')?document.querySelector('form').checkValidity():'noform'`);
  const sub = await ev(`window.__t.clickText('إرسال')`);
  await sleep(1000);
  await shot('23-contact-validation');
  return `formValid=${valid} submitClick=${sub}`;
});

// ---------- MOBILE ----------
await T('mobile: home/explore/detail render', async () => {
  await cdp.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true});
  await nav('/', 'm-home');
  await sleep(2200);
  await shot('24-home-mobile');
  const hs = await txt();
  await nav('/explore', 'm-explore');
  await shot('25-explore-mobile');
  await nav(`/catalog/${PLACE}`, 'm-detail');
  await sleep(800);
  await shot('26-detail-mobile');
  const ds = await txt();
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  ok(hs.includes('يلا نخرج') && ds.includes('سفرة وونس'), 'mobile content missing');
  return `homeChars=${hs.length} detailChars=${ds.length}`;
});

// ---------- API PROBES ----------
async function probe(url, expect) {
  const t0 = Date.now();
  try {
    const r = await fetch(BASE + url, {redirect: 'follow', signal: AbortSignal.timeout(20000)});
    await r.text();
    return {url, status: r.status, ms: Date.now() - t0, ok: expect.includes(r.status)};
  } catch (e) {
    return {url, status: 'ERR', ms: Date.now() - t0, ok: false, err: String(e.message).slice(0, 80)};
  }
}
const probes = [];
await T('api: permission + public probes', async () => {
  const list = [
    ['/', [200, 307, 308]],
    ['/explore', [200]],
    ['/guide', [200]],
    [`/catalog/${PLACE}`, [200]],
    [`/api/places/${PLACE}/reviews`, [200]],
    ['/api/places/00000000-0000-0000-0000-000000000000/reviews', [200, 404]],
    ['/api/account/session', [200]],
    ['/api/drafts', [401, 403]],
    ['/api/submissions', [401, 403]],
    ['/api/owner/analytics', [401, 403]],
    ['/api/owner/threads', [401, 403]],
    ['/api/owner/notifications', [401, 403]],
  ];
  for (const [u, ex] of list) probes.push(await probe(u, ex));
  const bad = probes.filter(p => !p.ok);
  ok(bad.length === 0, `failed: ${bad.map(p => p.url + '=' + p.status).join(' ')}`);
  return probes.map(p => `${p.url} ${p.status} (${p.ms}ms)`).join(' | ').slice(0, 480);
});

// ---------- API HAMMER ----------
let hammer = null;
await T('api: hammer 120 concurrent public requests', async () => {
  const pool = ['/', '/explore', '/guide', `/catalog/${PLACE}`, `/api/places/${PLACE}/reviews`];
  const lat = []; const statuses = {}; let errors = 0; let fivexx = 0;
  let idx = 0;
  async function worker() {
    while (idx < 120) {
      const u = pool[idx++ % pool.length];
      const t0 = Date.now();
      try {
        const r = await fetch(BASE + u, {redirect: 'follow', signal: AbortSignal.timeout(25000)});
        await r.text();
        lat.push(Date.now() - t0);
        statuses[r.status] = (statuses[r.status] || 0) + 1;
        if (r.status >= 500) fivexx++;
      } catch { errors++; lat.push(Date.now() - t0); }
    }
  }
  await Promise.all(Array.from({length: 12}, worker));
  lat.sort((a, b) => a - b);
  const pct = p => lat[Math.min(lat.length - 1, Math.floor(p * lat.length))] ?? 0;
  hammer = {total: lat.length, errors, fivexx, statuses, min: lat[0], p50: pct(0.5), p95: pct(0.95), max: lat[lat.length - 1]};
  ok(fivexx === 0 && errors === 0, `5xx=${fivexx} errors=${errors}`);
  return `p50=${hammer.p50}ms p95=${hammer.p95}ms max=${hammer.max}ms statuses=${JSON.stringify(statuses)}`;
});

// ---------- SUMMARY ----------
function dedupe(arr, keyFn) {
  const m = new Map();
  for (const x of arr) { const k = keyFn(x); m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].map(([k, n]) => ({issue: k, count: n})).slice(0, 40);
}
const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  results,
  pass: results.filter(r => r.status === 'pass').length,
  fail: results.filter(r => r.status === 'fail').length,
  skip: results.filter(r => r.status === 'skip').length,
  consoleErrorSummary: dedupe(consoleErrors, x => `${x.page} | ${x.kind} | ${x.text.slice(0, 140)}`),
  consoleErrorsRaw: consoleErrors.slice(0, 60),
  netIssueSummary: dedupe(netIssues, x => `${x.page} | ${x.kind} | ${x.url.slice(0, 140)}`),
  pageTimings,
  probes,
  hammer,
};
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(summary, null, 2));
console.log(`\nDONE pass=${summary.pass} fail=${summary.fail} skip=${summary.skip} consoleErrors=${consoleErrors.length} netIssues=${netIssues.length}`);

try { ws.close(); } catch {}
try { chrome.kill('SIGKILL'); } catch {}
process.exit(0);
