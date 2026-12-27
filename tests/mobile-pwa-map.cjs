'use strict';
// Static + asset guard for the production map style and the mobile/PWA web
// surface (Android Chrome installability + iOS Safari home-screen basics).
// This does not replace a real-device test; browser/device runs are separate.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

const catalogMap=read('src/components/CatalogMap.tsx');
assert.match(catalogMap,/streets-v2/,'production map uses warm MapTiler streets style (MarkedPlace/Mapbox-like)');
assert.match(catalogMap,/className:'yn-map-tiles'/,'tile layer carries the vivid map class');
assert.doesNotMatch(catalogMap,/L\.control\.zoom/,'no separate Leaflet zoom box over the chips');
assert.match(catalogMap,/aria-label=\"تكبير الخريطة\"/,'zoom-in joins the single stacked tools column');
assert.match(catalogMap,/firstLocated\?15:12/,'empty catalog opens at wider district zoom 12');
assert.match(catalogMap,/yn-map-tool-button/,'custom map tools are rendered');
assert.match(catalogMap,/aria-label="تحديد موقعي"/,'locate button is labelled');
assert.match(catalogMap,/navigator\.geolocation/,'locate uses the real browser geolocation API');
assert.doesNotMatch(catalogMap,/L\.control\.scale/,'no scale bar is shown on the map');
assert.match(catalogMap,/L\.control\.attribution\(\{prefix:false,position:'bottomright'\}\)/,'attribution has no Leaflet prefix and sits discreetly bottom-right');
assert.doesNotMatch(catalogMap,/position:'absolute',top:10,left:10/,'no decorative city chip overlays the map');
assert.match(catalogMap,/requestFullscreen/,'fullscreen tool uses the real Fullscreen API');
assert.match(catalogMap,/ملء الشاشة غير متاح على هذا المتصفح/,'fullscreen failure is reported honestly (e.g. iPhone Safari)');

const exploreMap=read('src/components/ExploreMap.tsx');
assert.match(exploreMap,/className:'yn-map-tiles'/,'demo map uses the same vivid tiles');
assert.doesNotMatch(exploreMap,/L\.control\.zoom/,'demo map zoom joins its stacked tools too');
assert.match(exploreMap,/aria-label=\"تكبير الخريطة\"/,'demo map has stacked zoom buttons');

const css=read('src/app/globals.css');
assert.match(css,/\.yn-map-tiles\{filter:saturate\(1\.28\)/,'warm map tiles pop like the reference Mapbox style');
assert.match(css,/\.leaflet-control-attribution\{[^}]*font-size:9px/,'legal attribution stays tiny and subtle');
assert.match(css,/\.yn-map-tool-button\{width:44px;height:44px/,'map tool buttons meet the 44px touch target');
assert.match(css,/\.leaflet-control-zoom a\{width:40px!important;height:40px!important/,'leaflet zoom buttons are enlarged for touch');
assert.match(css,/\.mobile-nav\{position:fixed/,'mobile bottom navigation exists');
assert.match(css,/env\(safe-area-inset-bottom\)/,'safe-area inset is respected (notched phones)');
assert.match(css,/body\{overflow-x:clip\}/,'no horizontal page overflow on small screens');
assert.match(css,/max-width:1000px/,'tablet/phone breakpoints exist');

const layout=read('src/app/layout.tsx');
assert.match(layout,/viewportFit: 'cover'/,'viewport covers notched screens');
assert.match(layout,/manifest: '\/manifest\.webmanifest'/,'web app manifest is linked');
assert.match(layout,/appleWebApp: \{ capable: true/,'iOS home-screen app mode is enabled');
assert.match(layout,/apple-mobile-web-app-capable/,'explicit iOS app-capable meta is emitted');
assert.match(layout,/apple: '\/pwa\/icon-180\.png'/,'iOS touch icon is declared');

const manifest=JSON.parse(read('public/manifest.webmanifest'));
assert.equal(manifest.display,'standalone');
assert.equal(manifest.start_url,'/');
assert.equal(manifest.scope,'/');
assert.ok(manifest.name&&manifest.short_name,'manifest names present');
assert.doesNotMatch(manifest.description,/تجريبي/,'manifest no longer describes a demo product');
const iconSizes=new Set(manifest.icons.map(i=>i.sizes));
for(const s of ['192x192','512x512'])assert.ok(iconSizes.has(s),`manifest icon ${s} present`);
assert.ok(manifest.icons.some(i=>i.purpose==='maskable'&&i.sizes==='512x512'),'maskable 512 icon present');

function pngSize(rel){
 const buf=fs.readFileSync(path.join(__dirname,'..',rel));
 assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a',`${rel} is a PNG`);
 return [buf.readUInt32BE(16),buf.readUInt32BE(20)];
}
assert.deepEqual(pngSize('public/pwa/icon-180.png'),[180,180]);
assert.deepEqual(pngSize('public/pwa/icon-192.png'),[192,192]);
assert.deepEqual(pngSize('public/pwa/icon-512.png'),[512,512]);
assert.deepEqual(pngSize('public/pwa/maskable-512.png'),[512,512]);
assert.ok(Array.isArray(manifest.shortcuts)&&manifest.shortcuts.length>=3,'manifest declares home-screen shortcuts');
assert.ok(manifest.shortcuts.some(x=>x.url==='/explore')&&manifest.shortcuts.some(x=>x.url==='/favorites'),'shortcuts cover explore + favorites');
assert.match(layout,/startupImage:/,'iOS startup images are declared');
assert.deepEqual(pngSize('public/pwa/splash/splash-1290x2796.png'),[1290,2796]);
assert.deepEqual(pngSize('public/pwa/splash/splash-750x1334.png'),[750,1334]);

const sw=read('public/sw.js');
assert.match(sw,/addEventListener\('fetch'/,'service worker handles navigations (installability/offline)');
assert.match(sw,/offline\.html/,'offline fallback page is cached');
assert.ok(fs.existsSync(path.join(__dirname,'..','public/offline.html')),'offline.html exists');
assert.match(read('src/components/ServiceWorkerRegistration.tsx'),/serviceWorker\.register\('\/sw\.js'\)/,'service worker is registered');

console.log('mobile/PWA + clean map guard checks passed (static/asset level; real-device install not claimed)');
