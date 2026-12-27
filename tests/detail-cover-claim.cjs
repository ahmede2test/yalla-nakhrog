const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const page = read('src/app/catalog/[id]/page.tsx');
const ctaStart = page.indexOf('pd-cover-ctas');
const tabsStart = page.indexOf('<PlaceDetailTabs');
assert.ok(ctaStart > -1 && tabsStart > ctaStart, 'cover CTA bar found before the tabs');
const ctaSegment = page.slice(ctaStart, tabsStart);
assert.ok(!ctaSegment.includes('<ClaimPlace'), 'claim form must NOT live inside the cover CTA bar (it stretched the pills into slabs on desktop)');
assert.ok(ctaSegment.includes('<PlaceChat'), 'chat button stays in the cover CTA bar');
assert.ok(ctaSegment.includes('pd-cover-cta'), 'call/whatsapp pills stay in the cover CTA bar');
assert.match(page, /<ClaimPlace[^>]*\/>\s*<section className="pd-card" id="pd-profile"/, 'claim form renders in the profile flow, right before the about card');

const claim = read('src/components/ClaimPlace.tsx');
assert.ok(claim.includes("setState('hidden')"), 'claim widget hides itself when ineligible');
assert.ok(/return null/.test(claim), 'hidden claim renders nothing (no empty card in the profile flow)');

const css = read('src/app/globals.css');
assert.ok(css.includes('.pd-cover-ctas{align-items:flex-start}'), 'CTA pills can never stretch vertically again');
assert.ok(css.includes('@media (max-width:1020px)') && css.includes('.pd-cover-text{bottom:84px'), 'tablet widths lift the title clear of the CTA row');

console.log('detail-cover-claim guard PASS');
