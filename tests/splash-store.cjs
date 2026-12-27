const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const workflow = read('.github/workflows/build-store.yml');
assert.ok(workflow.includes('Splash.imageset'), 'iOS job installs into the Splash imageset');
assert.ok(workflow.includes('gen-splash.py'), 'iOS splash is rendered by the branded generator');
assert.ok(workflow.includes('sips -g pixelWidth'), 'iOS splash reads each template size');
assert.ok(workflow.includes('play-store/splash-2732.jpg'), 'Android splash still generated from the master artwork');
assert.ok(workflow.includes('IOS_P12_BASE64') && workflow.includes('IOS_PROVISIONING_PROFILE_BASE64'), 'optional iOS signing via repo secrets');
assert.ok(workflow.includes('building UNSIGNED IPA'), 'unsigned fallback stays explicit when no signing secrets exist');
assert.ok(workflow.includes('PROVISIONING_PROFILE_SPECIFIER'), 'signed build uses the installed provisioning profile');

const gen = read('play-store/gen-splash.py');
assert.ok(gen.includes('fit(') && gen.includes('0.9'), 'generator fits text to width so portrait never clips');
assert.ok(gen.includes('YN_FONT'), 'generator resolves fonts across runner images');

const master = fs.statSync(path.join(root, 'play-store/splash-2732.jpg'));
assert.ok(master.size > 100000, 'master splash is a rich image, not a flat placeholder');

function pngSize(file) {
  const buf = fs.readFileSync(path.join(root, file));
  assert.strictEqual(buf.toString('ascii', 1, 4), 'PNG');
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}
for (const [name, w, h] of [
  ['splash-750x1334.png', 750, 1334],
  ['splash-1125x2436.png', 1125, 2436],
  ['splash-1170x2532.png', 1170, 2532],
  ['splash-1179x2556.png', 1179, 2556],
  ['splash-1242x2208.png', 1242, 2208],
  ['splash-1290x2796.png', 1290, 2796],
]) {
  assert.deepStrictEqual(pngSize(`public/pwa/splash/${name}`), [w, h], `${name} has exact launch dimensions`);
}

const css = read('src/app/globals.css');
assert.ok(css.includes('.pd-cover-fallback{justify-content:flex-start}'), 'PR73: watermark moved to inline-start, clear of the mobile avatar');

const promo = fs.statSync(path.join(root, 'public/demo/restaurant-promo.webm'));
assert.ok(promo.size > 100000, 'restaurant demo video exists on the site domain');

// PR #77: white splash (image-292) — 1.5s native, white bg, Alexandria type.
assert.ok(workflow.includes('launchShowDuration: 1500'), 'native splash shows exactly 1.5s on store builds');
assert.ok(workflow.includes("backgroundColor: '#FFFFFF'"), 'native splash background is pure white');
assert.ok(workflow.includes("androidScaleType: 'CENTER'"), 'Android splash is letterboxed on white, never cropped');
assert.ok(!workflow.includes('-resize 480x320^'), 'Android splash conversion pads instead of cropping');
assert.ok(workflow.includes('-background white'), 'Android splash drawables are padded with white');
assert.ok(workflow.includes('versionCode'), 'store build bumps the Android versionCode');
assert.ok(gen.includes('Alexandria-Bold.ttf'), 'splash type is Alexandria (embedded statics in play-store/fonts)');
assert.ok(gen.includes('uharfbuzz'), 'Arabic splash text is shaped with HarfBuzz');
assert.ok(gen.includes("icon_tile"), 'splash uses the approved icon #2 tile');

// PR #78: iOS splash must not depend on CI python (pre-rendered assets win,
// generator is fallback, shaping failures degrade to reshaper, never fail).
assert.ok(workflow.includes('splash-ios/'), 'iOS job prefers committed pre-rendered splash assets');
assert.ok(workflow.includes('pre-rendered branded splash'), 'iOS job logs pre-rendered copies');
assert.ok(gen.includes('reshaper fallback'), 'generator degrades gracefully when HarfBuzz shaping fails');
assert.deepStrictEqual(pngSize('play-store/splash-ios/2732x2732.png'), [2732, 2732], 'pre-rendered iOS splash has exact template dimensions');

// PR #80: signed paths must produce genuinely uploadable store files.
assert.ok(workflow.includes('-exportArchive'), 'signed iOS path exports a real App Store IPA');
assert.ok(workflow.includes('ExportOptions.plist'), 'signed iOS path generates export options');
assert.ok(workflow.includes('YallaNakhrog-iOS-signed'), 'signed IPA artifact is named honestly');
assert.ok(workflow.includes('YallaNakhrog-iOS-unsigned'), 'unsigned IPA artifact remains for sideload testing');

assert.ok(workflow.includes('Keystore verified'), 'signing step pre-flights the keystore with readable diagnostics');

assert.ok(/Build debug APK and release AAB[\s\S]{0,300}ANDROID_KEYSTORE_PASSWORD/.test(workflow), 'gradle build step receives the signing passwords via env');

assert.ok(workflow.includes('action-gh-release'), 'direct-download release publishing present');
assert.ok(workflow.includes('android-build-'), 'release tag naming present');

console.log('splash-store guard PASS');
