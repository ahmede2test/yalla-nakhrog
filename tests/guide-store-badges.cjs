'use strict';
// Guard for PR #68: the live store-badges image (PR #65 footer artwork) also
// shows in the guide's install section, on the same deep-green panel it was
// designed for — an illustrative image, not a download link.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const guide = read('src/app/guide/page.tsx');
const installAt = guide.indexOf('id="install-app"');
const badgesAt = guide.indexOf('app-badges.png');
assert.ok(installAt > -1 && badgesAt > installAt, 'badges image sits inside the install section');
assert.match(guide, /yg-badges/, 'guide badges panel class present');
assert.match(read('src/components/SiteFooter.tsx'), /app-badges\.png/, 'footer keeps the same live image');

const css = read('src/app/globals.css');
assert.match(css, /PR #68/, 'css PR #68 block present');
assert.match(css, /\.yg-badges\{[^}]*#2e4a3e/, 'guide badges panel uses the footer deep green');

console.log('guide store badges guard checks passed');
