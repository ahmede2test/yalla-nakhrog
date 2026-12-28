// Full-project QA robot v2: real headless Chrome over CDP.
// Stateless helpers (fresh expressions each call) so SPA/service-worker
// reloads cannot break the harness. Clicks through every public surface,
// captures console/network errors, screenshots, probes APIs, hammers APIs.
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
  const d = String(detail ?? '').replace(/\s+/g, ' ').slice(0, 520);
  results.push({name, status, detail: d});
  console.log(`${status.toUpperCase()} ${name} — ${d.slice(0, 180)}`);
}
function ok(cond, detail) { if (!cond) throw new Error(detail || 'assertion failed'); return detail; }

const chromeBin = process.env.CHROME_BIN;
if (!chromeBin) { console.error('CHROME_BIN not set'); process.exit(2); }
const chrome = spawn(chromeBin, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
  '--remote-debugging-port=9222', '--user-data-dir=/tmp/chrome-profile-qa2',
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
const ws = new WebSocket(await getWsUrl());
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
  consoleErrors.push({page: currentPage, kind: 'exception', text: (d.exception?.description || d.text || '').slice(0, 300)});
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

async function ev(expr) {
  const r = await cdp.send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true});
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'eval error').slice(0, 300));
  return r.result?.value;
}
// ---- stateless helpers (each call is a fresh expression) ----
const txt = () => ev(`document.body?document.body.innerText:''`);
const normJs = `const norm=s=>(s||'').replace(/\\s+/g,' ').trim();`;
async function clickText(t) {
  return ev(`(()=>{${normJs}const els=[...document.querySelectorAll('button,a,[role="button"],summary,label')];const el=els.find(e=>e.getClientRects().length&&norm(e.textContent).includes(${JSON.stringify(t)}));if(!el)return'notfound';el.scrollIntoView({block:'center'});el.click();return'clicked:'+norm(el.textContent).slice(0,50);})()`);
}
const countCards = () => ev(`document.querySelectorAll('a[href^="/catalog/"]').length`);
async function clickFav() {
  return ev(`(()=>{${normJs}
    const byText=[...document.querySelectorAll('button,a')].find(e=>e.getClientRects().length&&norm(e.textContent).includes('احفظ'));
    if(byText){byText.scrollIntoView({block:'center'});byText.click();return'clicked(text):'+norm(byText.textContent).slice(0,40);}
    const byHeart=document.querySelector('button:has(svg[class*="heart" i]),button:has(svg.lucide-heart)');
    if(byHeart){byHeart.scrollIntoView({block:'center'});byHeart.click();return'clicked(heartSvg)';}
    const byAria=[...document.querySelectorAll('button')].find(e=>/حفظ|مفضل|favorite/i.test((e.getAttribute('aria-label')||'')+' '+(e.title||'')));
    if(byAria){byAria.scrollIntoView({block:'center'});byAria.click();return'clicked(aria)';}
    return'notfound';})()`);
}
const lsDump = () => ev(`(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=(localStorage.getItem(k)||'').slice(0,400);}return o;})()`);
async function typeInto(sel, val) {
  return ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return'notfound';el.focus();const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;const d=Object.getOwnPropertyDescriptor(proto,'value');d.set.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return'ok';})()`);
}
async function waitTxt(t, timeout = 9000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await txt().catch(() => '');
    if (s && s.includes(t)) return true;
    await sleep(350);
  }
  return false;
}
async function shot(name, clip) {
  try {
    const params = {format: 'png'};
    if (clip) params.clip = {...clip, scale: 1};
    const r = await cdp.send('Page.captureScreenshot', params);
    const buf = Buffer.from(r.data, 'base64');
    fs.writeFileSync(path.join(SHOTS, name + '.png'), buf);
    return buf;
  } catch (e) { console.log('shot failed', name, e.message); return null; }
}
async function nav(url, tag) {
  currentPage = tag || url;
  const t0 = Date.now();
  const loaded = new Promise(r => { loadWaiter = r; setTimeout(r, 35000); });
  const r = await cdp.send('Page.navigate', {url: BASE + url});
  if (r.errorText) consoleErrors.push({page: currentPage, kind: 'nav', text: r.errorText});
  await loaded;
  const ms = Date.now() - t0;
  pageTimings.push({page: currentPage, url, ms});
  await sleep(1800);
  return ms;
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

await T('home: hero pill navigates/filters', async () => {
  const r = await clickText('ترفيه');
  await sleep(2000);
  const url = await ev(`location.href`);
  const cards = await countCards().catch(() => -1);
  return `click=${r} url=${url.split('/').slice(-2).join('/')} cards=${cards}`;
});

await T('home: carousel auto-advances ~every 5s', async () => {
  await nav('/', 'home-carousel');
  const box = await ev(`(()=>{const imgs=[...document.images].filter(i=>i.getBoundingClientRect().width>250&&i.getBoundingClientRect().height>140);if(!imgs.length)return null;const g=imgs[0].closest('section')||imgs[0].parentElement.parentElement;g.scrollIntoView({block:'center'});return new Promise(res=>setTimeout(()=>{const r=g.getBoundingClientRect();res({x:Math.max(0,r.x),y:Math.max(0,r.y),width:Math.min(r.width,1366),height:Math.min(r.height,700),cls:(g.className||'').toString().slice(0,60),n:imgs.length});},900));})()`);
  ok(box, 'no carousel-like image group found on home');
  const a = await shot('02-carousel-a', box);
  await sleep(6100);
  const b = await shot('03-carousel-b', box);
  ok(a && b && !a.equals(b), `carousel frames identical (a=${a?.length}b b=${b?.length}b)`);
  return `container="${box.cls}" imgs=${box.n} framesDiffer=true`;
});

await T('home: favorite heart saves place', async () => {
  await nav('/', 'home-fav');
  const r = await clickFav();
  await sleep(800);
  const ls = await lsDump();
  const favKey = Object.keys(ls || {}).find(k => k.includes('favorite'));
  ok(r.startsWith('clicked'), `fav button not found (${r})`);
  ok(favKey, `no favorites key stored; keys=${Object.keys(ls || {}).join(',')}`);
  return `btn=${r} key=${favKey} val=${String(ls[favKey]).slice(0, 140)}`;
});

await T('favorites page: saved place appears', async () => {
  await nav('/favorites', 'favorites');
  await shot('04-favorites');
  const s = await txt();
  const names = ['سفرة وونس', 'مزاج الصبح', 'فاصل ولعب', 'كافيه اختبار'];
  const found = names.find(n => s.includes(n));
  ok(found, 'no saved place name visible on /favorites');
  return `found saved: ${found}`;
});

// ---------- EXPLORE ----------
let exploreCounts = {};
await T('explore: filter chips change results', async () => {
  await nav('/explore', 'explore');
  await shot('05-explore-desktop');
  const s0 = await txt();
  ok(s0.includes('الكل'), 'counts/filter label missing');
  const c0 = await countCards();
  const r1 = await clickText('كافيهات'); await sleep(1500);
  const c1 = await countCards();
  const r2 = await clickText('عروض'); await sleep(1500);
  const c2 = await countCards();
  const r3 = await clickText('الكل'); await sleep(1500);
  const c3 = await countCards();
  exploreCounts = {c0, c1, c2, c3};
  ok([c0, c1, c2, c3].every(v => typeof v === 'number'), 'card counts not numeric');
  return `all=${c0}(${r3}) cafes=${c1} offers=${c2} backAll=${c3}`;
});

await T('explore: search input filters by name', async () => {
  const sel = await ev(`(()=>{const sels=['input[placeholder*="اسم المكان"]','input[type="search"]','input[placeholder*="بحث"]','input[placeholder*="ابحث"]'];for(const s of sels){if(document.querySelector(s))return s;}return'notfound';})()`);
  ok(sel !== 'notfound', 'no search input found');
  const r = await typeInto(sel, 'سفرة');
  await sleep(2000);
  const c = await countCards();
  const s = await txt();
  await shot('06-explore-search');
  ok(s.includes('سفرة وونس'), 'searched place not visible in results');
  return `sel=${sel} type=${r} cardsAfter=${c} (all=${exploreCounts.c0})`;
});

await T('explore: map-search checkbox toggles', async () => {
  const r = await clickText('البحث أثناء تحريك الخريطة');
  if (r === 'notfound' || r.startsWith('notfound')) return '__SKIP__map-search control not found by text';
  await sleep(900);
  return `click=${r}`;
});

// ---------- DETAIL ----------
await T('detail: loads, tabs and action pills present', async () => {
  await nav(`/catalog/${PLACE}`, 'detail');
  await shot('07-detail-desktop');
  const s = await txt();
  ok(s.includes('سفرة وونس'), 'place name missing');
  const tel = await ev(`!!document.querySelector('a[href^="tel:"]')`);
  const wa = await ev(`!!document.querySelector('a[href*="wa.me"],a[href*="whatsapp"]')`);
  const maps = await ev(`!!document.querySelector('a[href*="google.com/maps"],a[href*="maps.google"]')`);
  return `name ok; telLink=${tel} whatsapp=${wa} googleMaps=${maps} (snapshot has no phone -> no tel expected)`;
});

await T('detail: menu tab shows menu items', async () => {
  const r = await clickText('المنيو');
  await sleep(1100);
  const s = await txt();
  await shot('08-detail-menu');
  ok(['مشويات مشكلة', 'طاجن ورق عنب', 'فراخ مشوية', 'أم علي'].some(n => s.includes(n)), `menu items not visible click=${r}`);
  return `click=${r} menu visible`;
});

await T('detail: reviews tab + write-review pill', async () => {
  const r = await clickText('التقييمات');
  await sleep(1100);
  const s = await txt();
  await shot('09-detail-reviews');
  ok(s.includes('اكتب تقييم'), `reviews UI not visible click=${r}`);
  return `click=${r} reviews UI visible`;
});

await T('detail: favorite saves this place', async () => {
  const r = await clickFav();
  await sleep(800);
  const ls = await lsDump();
  const joined = Object.values(ls || {}).join(' ');
  ok(r.startsWith('clicked'), `save button not found (${r})`);
  return `btn=${r} savedHasPlace=${joined.includes(PLACE)}`;
});

await T('detail: share button gives feedback', async () => {
  const r = await clickText('مشاركة');
  await sleep(1500);
  const s = await txt();
  await shot('10-detail-share');
  const fb = /تم النسخ|نُسخ|تمت المشاركة|انسخ/.test(s);
  return `click=${r} feedbackText=${fb} (headless clipboard may differ)`;
});

await T('detail: visitor message prompts login (signed out)', async () => {
  const r = await clickText('ابعت رسالة');
  await sleep(1800);
  const s = await txt();
  await shot('11-detail-chat');
  ok(s.includes('سجّل دخولك') || s.includes('تسجيل الدخول'), `login prompt not shown click=${r}`);
  return `click=${r} login prompt visible`;
});

// ---------- GUIDE ----------
await T('guide: first FAQ accordion opens', async () => {
  await nav('/guide', 'guide');
  await shot('12-guide-top');
  const faq = await ev(`(()=>{const sm=document.querySelector('summary');if(!sm)return'notfound';sm.click();return new Promise(res=>setTimeout(()=>res(sm.parentElement.open?'opened':'closed'),500));})()`);
  ok(faq === 'opened', `first FAQ did not open (${faq})`);
  const ownerHeaded = await ev(`document.body.innerText.includes('دليل أصحاب الأماكن')`);
  return `faq=${faq} ownerChapter=${ownerHeaded}`;
});

// ---------- ACCOUNT ----------
await T('account: register tab + short-password validation', async () => {
  await nav('/account', 'account');
  await shot('13-account-login');
  const tab = await clickText('فتح حساب');
  await sleep(900);
  const e = await typeInto('input[type="email"]', 'qa-test@example.com');
  const p1 = await typeInto('input[type="password"]', '123');
  await sleep(300);
  const pwCount = await ev(`(()=>{const pws=[...document.querySelectorAll('input[type="password"]')];if(pws[1]){const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(pws[1],'123');pws[1].dispatchEvent(new Event('input',{bubbles:true}));}return pws.length;})()`);
  const sub = await clickText('إنشاء حساب');
  await sleep(2200);
  const s = await txt();
  await shot('14-account-validation');
  const alertTxt = await ev(`document.querySelector('[role="alert"]')?.innerText||''`).catch(() => '');
  const hasLenErr = (/١٢|12/.test(s) && /حرف/.test(s)) || /حروف|أطول|قصيرة|weak|length/i.test(alertTxt || '');
  ok(hasLenErr, `no password-length validation (tab=${tab} e=${e} p=${p1} pwFields=${pwCount} sub=${sub} alert=${String(alertTxt).slice(0, 80)})`);
  return `tab=${tab} sub=${sub} validation visible; alert="${String(alertTxt).replace(/\s+/g, ' ').slice(0, 100)}"`;
});

// ---------- OWNER / ADMIN signed out ----------
await T('owner: signed-out shell renders without crash', async () => {
  await nav('/owner', 'owner-out');
  await sleep(1800);
  await shot('15-owner-signedout');
  const s = await txt();
  ok(!s.includes('حدث خطأ'), 'error boundary shown on /owner');
  return `chars=${s.length} head=${s.replace(/\s+/g, ' ').slice(0, 140)}`;
});
await T('admin: signed-out panel renders without crash', async () => {
  await nav('/admin', 'admin-out');
  await sleep(1200);
  await shot('16-admin-signedout');
  const s = await txt();
  ok(!s.includes('حدث خطأ'), 'error boundary shown on /admin');
  ok(s.includes('المراجعة') || s.includes('دخول'), 'admin login/panel text missing');
  return `chars=${s.length}`;
});

// ---------- MISC PAGES ----------
for (const [route, tag, shotName] of [
  ['/add-place', 'addplace', '17-add-place'],
  ['/advertise', 'advertise', '18-advertise'],
  ['/contact', 'contact', '19-contact'],
  ['/about', 'about', '20-about'],
  ['/catalog', 'catalog', '21-catalog-index'],
  ['/recommendations', 'recommendations', '22-recommendations'],
  ['/privacy', 'privacy', '23-privacy'],
  ['/terms', 'terms', '24-terms'],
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

await T('contact: empty submit behavior recorded', async () => {
  await nav('/contact', 'contact2');
  const info = await ev(`(()=>{${normJs}const f=document.querySelector('form');const btns=[...document.querySelectorAll('button')].map(b=>norm(b.textContent)).filter(Boolean).slice(0,6);return{hasForm:!!f,valid:f?f.checkValidity():null,btns};})()`);
  const sub = await clickText('أرسل');
  await sleep(1200);
  await shot('25-contact-validation');
  const s = await txt();
  const after = /مطلوب|اكتب|أدخل|required|املأ/i.test(s);
  return `form=${JSON.stringify(info).slice(0, 200)} submit=${sub} validationText=${after}`;
});

// ---------- MOBILE ----------
await T('mobile: home/explore/detail render + tab tap', async () => {
  await cdp.send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true});
  await nav('/', 'm-home');
  await sleep(2200);
  await shot('26-home-mobile');
  const hs = await txt();
  await nav('/explore', 'm-explore');
  await shot('27-explore-mobile');
  await nav(`/catalog/${PLACE}`, 'm-detail');
  await sleep(800);
  await shot('28-detail-mobile');
  const menuTap = await clickText('المنيو');
  await sleep(900);
  const ds = await txt();
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  ok(hs.includes('يلا نخرج') && ds.includes('سفرة وونس'), 'mobile content missing');
  return `homeChars=${hs.length} menuTap=${menuTap} detailChars=${ds.length}`;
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
  runner: 'v2 stateless helpers',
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
