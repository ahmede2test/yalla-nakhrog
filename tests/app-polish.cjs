'use strict';
// Guard for PR #71 (app polish from the owner's phone screenshots):
// attractive wine splash artwork everywhere it is consumed, the web
// footer hidden inside the installed app, detail-cover readability fixes,
// and the plain-language store-launch chapter in the guide.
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

assert.match(read('public/manifest.webmanifest'), /"background_color":"#7c2d31"/, 'PWA splash background matches the wine artwork');
const workflow = read('.github/workflows/build-store.yml');
assert.equal((workflow.match(/backgroundColor: '#7c2d31'/g) || []).length, 2, 'both Capacitor splash configs use the wine background');

assert.ok(fs.existsSync(path.join(root, 'src/components/AppShellGate.tsx')), 'app-shell gate component exists');
assert.match(read('src/app/layout.tsx'), /AppShellGate/, 'layout mounts the app-shell gate');
const css = read('src/app/globals.css');
assert.match(css, /PR #71/, 'css PR #71 block present');
assert.match(css, /@media \(display-mode: standalone\)\{\.site-footer\{display:none!important\}\}/, 'footer hidden in installed PWA');
assert.match(css, /\.app-native \.site-footer\{display:none!important\}/, 'footer hidden in the native shell');
assert.match(css, /\.pd-cover-fallback svg\{width:132px/, 'fallback glyph shrunk to a corner watermark');
assert.match(css, /\.pd-cover-avatar\{top:14px/, 'mobile cover avatar moves to the corner, clear of the CTAs');
assert.match(read('src/app/guide/page.tsx'), /store-launch/, 'guide explains the store-launch requirements in plain language');

console.log('app polish guard checks passed');
