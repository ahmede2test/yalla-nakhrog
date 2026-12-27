'use strict';
// Guard for share previews + Google indexing readiness: favicon/logo, rich
// link previews (Open Graph/Twitter), indexable public pages, robots and
// sitemaps. Ranking itself is never guaranteed by code.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const layout = read('src/app/layout.tsx');
assert.match(layout, /metadataBase: new URL\(SITE_URL\)/, 'absolute canonical/OG base is set');
assert.match(layout, /robots: \{ index: true, follow: true/, 'public pages are indexable');
assert.doesNotMatch(layout, /index: false/, 'no blanket noindex in metadata');
assert.match(layout, /url: '\/brand\/icon\.svg'/, 'SVG logo favicon declared');
assert.match(layout, /url: '\/favicon\.ico'/, 'ico favicon declared (kills the default globe)');
assert.match(layout, /apple: '\/pwa\/icon-180\.png'/, 'iOS touch icon declared');
assert.match(layout, /openGraph:\s*\{[\s\S]*?images: \[\{ url: '\/og-image\.jpg', width: 1200, height: 630/, 'OG image is the 1200x630 share card');
assert.match(layout, /card: 'summary_large_image'/, 'Twitter large-image card declared');
assert.match(layout, /application\/ld\+json/, 'JSON-LD website schema emitted');
assert.match(layout, /SearchAction/, 'sitelinks search action declared');
assert.match(layout, /اكتشف أماكن حلوة قريبة منك/, 'description is a warm product pitch');

const config = read('next.config.ts');
assert.equal((config.match(/X-Robots-Tag/g) || []).length, 1, 'noindex is defined once, scoped — not global');
assert.match(config, /source: '\/workspace-demo'/, 'demo route stays noindexed');
assert.match(config, /source: '\/admin'/, 'admin stays noindexed');

const robots = read('src/app/robots.ts');
assert.match(robots, /sitemap-static\.xml/, 'robots advertises the static sitemap');
assert.match(robots, /disallow: \['\/admin', '\/account', '\/owner', '\/owner-place', '\/favorites', '\/api\/', '\/workspace-demo', '\/editorial-test', '\/review-test'\]/, 'private surfaces are disallowed');
assert.match(read('src/app/explore/page.tsx'), /canonical: '\/explore'/, 'explore has its own canonical');
assert.match(read('src/app/guide/page.tsx'), /canonical: '\/guide'/, 'guide has its own canonical');
assert.doesNotMatch(read('src/app/catalog/page.tsx'), /index: false/, 'catalog directory is indexable');
assert.match(read('src/app/catalog/[id]/page.tsx'), /generateMetadata/, 'place detail emits dynamic metadata');
assert.match(read('src/app/catalog/[id]/page.tsx'), /CafeOrCoffeeShop/, 'place detail emits LocalBusiness JSON-LD');
assert.doesNotMatch(layout, /alternates: \{ canonical: '\/' \}/, 'no global canonical poisoning subpages');

const staticSitemap = read('src/app/sitemap-static.xml/route.ts');
for (const p of ['/', '/explore', '/guide', '/about', '/add-place']) assert.ok(staticSitemap.includes(`'${p}'`), `static sitemap includes ${p}`);

const og = fs.statSync(path.join(__dirname, '..', 'public/og-image.jpg'));
assert.ok(og.size > 50000, 'og-image.jpg exists and is a real image payload');
const ico = fs.readFileSync(path.join(__dirname, '..', 'public/favicon.ico'));
assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0], 'favicon.ico is a valid ICO file');
assert.ok(fs.existsSync(path.join(__dirname, '..', 'public/brand/icon.svg')), 'brand SVG logo present');

console.log('SEO/share guard checks passed (favicon, OG/Twitter cards, indexable robots, sitemaps)');
