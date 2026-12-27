'use strict';
// Guard for PR #71 (app polish from the owner's phone screenshots):
// attractive wine splash artwork everywhere it is consumed, the web
// footer hidden inside the installed app, detail-cover readability fixes,
// and the persona-based user guide (user journeys only, no ops content).
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

function pngSize(file) {
  const b = fs.readFileSync(path.join(root, file));
  assert.equal(b.toString('ascii', 1, 4), 'PNG', file + ' is a PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
assert.deepEqual(pngSize('public/pwa/splash/splash-1290x2796.png'), [1290, 2796]);
assert.deepEqual(pngSize('public/pwa/splash/splash-750x1334.png'), [750, 1334]);
assert.ok(fs.statSync(path.join(root, 'play-store/splash-2732.jpg')).size > 10_000, 'android splash source regenerated');

assert.match(read('public/manifest.webmanifest'), /"background_color":"#FFFFFF"/, 'PWA splash background is the approved white splash (PR #77)');
const workflow = read('.github/workflows/build-store.yml');
assert.equal((workflow.match(/backgroundColor: '#FFFFFF'/g) || []).length, 2, 'both Capacitor splash configs use the white background (PR #77)');

assert.ok(fs.existsSync(path.join(root, 'src/components/AppShellGate.tsx')), 'app-shell gate component exists');
assert.match(read('src/app/layout.tsx'), /AppShellGate/, 'layout mounts the app-shell gate');
const css = read('src/app/globals.css');
assert.match(css, /PR #71/, 'css PR #71 block present');
assert.match(css, /@media \(display-mode: standalone\)\{\.site-footer\{display:none!important\}\}/, 'footer hidden in installed PWA');
assert.match(css, /\.app-native \.site-footer\{display:none!important\}/, 'footer hidden in the native shell');
assert.match(css, /\.pd-cover-fallback svg\{width:132px/, 'fallback glyph shrunk to a corner watermark');
assert.match(css, /\.pd-cover-avatar\{top:14px/, 'mobile cover avatar moves to the corner, clear of the CTAs');
const guide = read('src/app/guide/page.tsx');
assert.doesNotMatch(guide, /store-launch/, 'guide carries no store-launch ops content (moved to repo docs)');
assert.match(guide, /advertise-guide/, 'guide has a dedicated advertising-service chapter');
assert.match(guide, /الخدمة الإعلانية/, 'guide explains the advertising service in plain language');

// owner-pitch page: in-person phone presentation shown to place owners.
const ownerPitch = read('src/app/owner-pitch/page.tsx');
for (const needle of ['اسم مكانك هنا', '٤٩٩', '١٤٩٩', '/add-place', '٣ خطوات', 'قبل ما تتنشر'])
  assert.ok(ownerPitch.includes(needle), 'owner-pitch page includes: ' + needle);
assert.ok(read('src/app/advertise/page.tsx').includes('/owner-pitch'), 'advertise links to the owner pitch page');
assert.ok(read('src/app/globals.css').includes('.op-phone'), 'owner-pitch phone mock styles present');

// Social brand kit (PR #85): every platform asset at its official size.
for (const [file, dims] of [
  ['play-store/social/avatar-1024.png', [1024, 1024]],
  ['play-store/social/facebook-cover.png', [1640, 924]],
  ['play-store/social/youtube-banner.png', [2560, 1440]],
  ['play-store/social/x-header.png', [1500, 500]],
  ['play-store/social/launch-post-1080.png', [1080, 1080]],
  ['play-store/social/story-1080x1920.png', [1080, 1920]],
]) assert.deepEqual(pngSize(file), dims, file + ' dimensions');
assert.ok(read('play-store/social/README.md').includes('yallanakhrog'), 'social kit README present');

// Header logo/nav stability + back-to-top clearance (owner phone screenshots):
// the header must mount in its correct scroll state (no logo flash on
// navigation), crossfade logos instead of display-swapping, and the
// floating button must clear the mobile tab bar.
{
  const header = read('src/components/SiteHeader.tsx');
  assert.ok(header.includes("window.scrollY<24"), 'header initialises atTop from real scroll position');
  assert.ok(header.includes('header-logo-stack'), 'header logos are stacked for crossfade');
  assert.ok(header.includes('sessionRoleCache'), 'header session is cached across remounts');
  const css = read('src/app/globals.css');
  assert.ok(css.includes('.header-logo-stack img'), 'logo stack styles present');
  assert.ok(!css.includes('.header-logo-white{display'), 'no display-swap logo rules remain');
  assert.ok(css.includes('@media(max-width:700px){.back-to-top{bottom:calc(88px'), 'back-to-top clears the mobile tab bar');
}

// Marketing execution plan (owner-requested stepwise go-to-market).
for (const needle of ['القاعدة الذهبية', 'خطة الـ٣٠ يوم', 'الإيقاع الأسبوعي الثابت'])
  assert.ok(read('docs/marketing-execution-plan-ar.md').includes(needle), 'marketing plan includes: ' + needle);
assert.ok(fs.existsSync(path.join(root, 'docs/marketing-tracker-template.csv')), 'marketing tracker template exists');

console.log('app polish guard checks passed');
