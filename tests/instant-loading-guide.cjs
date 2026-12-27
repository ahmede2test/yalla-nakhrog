const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (f) => fs.readFileSync(f, 'utf8');
const exists = (f) => fs.existsSync(f);

// --- No blank "waiting" pages: every route shell renders instantly ---
for (const route of ['owner', 'admin', 'account', 'catalog', 'favorites', 'explore']) {
  const f = `src/app/${route}/loading.tsx`;
  assert.ok(exists(f), route + ' loading shell exists');
  const src = read(f);
  assert.match(src, /yn-skel/, route + ' loading shell shows skeleton');
  assert.match(src, /yn-loading-bar/, route + ' loading shell shows top bar');
  assert.match(src, /yn-sr-only/, route + ' loading shell keeps sr-only status');
}

// --- Owner workspace: shell immediately + session/data in parallel ---
const owner = read('src/components/OwnerWorkspace.tsx');
assert.doesNotMatch(owner, /جاري التحقق من الحساب/, 'owner no longer blank-checks');
assert.match(owner, /owner-shell-note/, 'owner instant shell note');
assert.match(owner, /yn-skel-field/, 'owner instant shell fields');
assert.match(owner, /Promise\.all\(\[call\(sessionPath\),\s*refresh\(\)/, 'owner session+data parallel');

// --- Admin review: checking skeleton instead of login flash, parallel queue ---
const review = read('src/components/ReviewTest.tsx');
assert.match(review, /\[checking,setChecking\]=useState\(true\)/, 'review checking state');
assert.match(review, /queue\(undefined,true\)/, 'review speculative parallel queue');
assert.match(review, /review-skel-rows/, 'review skeleton rows');
assert.match(review, /quiet=false/, 'review quiet queue mode');

// --- Account: no flash-of-login for signed-in users ---
const account = read('src/components/Account.tsx');
assert.match(account, /\[checking,setChecking\]=useState\(loginEnabled\)/, 'account checking state');
assert.match(account, /account-checking/, 'account skeleton shell');
assert.match(account, /setChecking\(false\)/, 'account clears checking (session + login paths)');

// --- Map: thin top bar, first-tile hide, short safety timeout ---
const map = read('src/components/CatalogMap.tsx');
assert.match(map, /yn-map-loading/, 'map thin loading bar');
assert.doesNotMatch(map, /height:420[\s\S]{0,40}بنحمّل الخريطة/, 'map no full overlay');
assert.match(map, /tileload/, 'map hides bar on first tile');
assert.match(map, /\},2500\);/, 'map safety timeout shortened');
assert.doesNotMatch(map, /\},8000\);/, 'map old 8s timeout gone');

// --- Favorites + recovery: skeletons, not lone text ---
for (const f of ['src/components/ReviewedFavorites.tsx', 'src/components/CatalogFavorites.tsx']) {
  const src = read(f);
  assert.match(src, /saved-skel-list/, f + ' skeleton list');
  assert.doesNotMatch(src, /<p role="status">بنحمّل المحفوظات…<\/p>/, f + ' no lone loading text');
}
const recovery = read('src/components/AccountRecovery.tsx');
assert.match(recovery, /account-checking/, 'recovery skeleton');
assert.doesNotMatch(recovery, /جاري التحقق من الرابط/, 'recovery no lone loading text');

// --- Guide redesign: two chapters, Yalla identity, steps + admin banner ---
const guide = read('src/app/guide/page.tsx');
assert.match(guide, /دليل المستخدم/, 'guide user chapter');
assert.match(guide, /دليل أصحاب الأماكن/, 'guide owners chapter');
assert.match(guide, /yg-hero/, 'guide hero band');
assert.match(guide, /yg-icon-tile/, 'guide icon tiles');
assert.match(guide, /guide-feature/, 'guide feature cards retained');
assert.match(guide, /yg-steps/, 'guide numbered steps');
assert.match(guide, /yg-admin-banner/, 'guide admin banner');
assert.match(guide, /الأسئلة الشائعة/, 'guide FAQ retained');
assert.match(guide, /faq-item/, 'guide FAQ accordion retained');
assert.match(guide, /استكشف الأماكن الآن/, 'guide CTA retained');
assert.doesNotMatch(guide, /className="guide-hero"/, 'guide old conflicting hero class gone');

const css = read('src/app/globals.css');
assert.match(css, /\.yn-skel\{/, 'css skeleton utility');
assert.match(css, /\.yn-map-loading\{/, 'css map bar');
assert.match(css, /\.yg-hero\{/, 'css guide hero');
assert.match(css, /prefers-reduced-motion:reduce\)\{[^}]*\.yn-skel\{animation:none\}/, 'css reduced motion for skeletons');

// --- Refresh-flash audit (2026-12-26): header never shows the wrong account state ---
const header = read('src/components/SiteHeader.tsx');
assert.match(header, /\[accountChecked,setAccountChecked\]=useState\(false\)/, 'header checked state');
assert.match(header, /setAccountChecked\(true\)/, 'header settles checked state');
assert.match(header, /header-login-checking/, 'header neutral checking label');
assert.match(header, /'حسابي'/, 'header neutral label while checking');
const headerCss = read('src/app/globals.css');
assert.match(headerCss, /\.header-login-checking\{/, 'header checking min-width reserves space');

// --- Map sharpness: retina tiles on hi-dpi screens ---
assert.match(map, /retinaTiles/, 'map retina detection');
assert.match(map, /@2x/, 'map retina tile suffix');

// --- Demo explore map placeholder is a skeleton, not lone text ---
const demoExplore = read('src/components/Explore.tsx');
assert.doesNotMatch(demoExplore, /<div className="map-loading">جاري/, 'demo map no lone loading text');
assert.match(demoExplore, /map-loading yn-skel/, 'demo map skeleton');

// --- Map caption removed from view (client asked): sr-only status only ---
assert.doesNotMatch(map, /<p role="status"><MapPin/, 'map visible caption removed');
assert.match(map, /located\.length===0\?<p role="status" className="yn-sr-only">/, 'map empty status is sr-only');
assert.match(map, /<p role="status" className="yn-sr-only">علامات الخريطة/, 'map populated status is sr-only');

// --- About page copy reflects the live product (no stale pre-launch claims) ---
const about = read('src/app/about/page.tsx');
assert.doesNotMatch(about, /لم تُفعّل|لم يُفعّلا|الخروجات التجريبي|بعد تجهيز الدليل/, 'about no stale pre-launch copy');
assert.match(about, /مكان منشور بعد المراجعة/, 'about states live status with a real count');
assert.match(about, /مراجعة بشرية قبل النشر/, 'about states human review before publishing');

console.log('instant loading + guide redesign guard checks passed');
