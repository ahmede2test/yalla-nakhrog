const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (f) => fs.readFileSync(f, 'utf8');

const page = read('src/app/catalog/[id]/page.tsx');
const gallery = read('src/components/PlaceGallery.tsx');
const suggested = read('src/components/SuggestedPlaces.tsx');
const tabs = read('src/components/PlaceDetailTabs.tsx');
const css = read('src/app/globals.css');

// --- Reference structure on the real detail page ---
assert.match(page, /تفاصيل عنا/, 'about card');
assert.match(page, /معرض الصور/, 'gallery card');
assert.match(page, /اللوكيشن/, 'map card');
assert.match(page, /ساعات العمل/, 'hours sidebar card');
assert.doesNotMatch(page, /تواصل مع المكان/, 'contact card removed from sidebar (cover CTAs remain)');
assert.match(page, /التصنيف/, 'category card');
assert.match(page, /المنطقة/, 'region card');
assert.match(page, /أماكن مقترحة لك/, 'suggested section');
assert.match(tabs, /pd-layout/, 'two-column profile layout inside tabs');
assert.match(page, /catalog-detail-gallery/, 'legacy gallery hook retained');

// --- Real data wiring only ---
assert.match(page, /catalogDetail\(id\.data\)/, 'detail from catalogDetail');
assert.match(page, /searchCatalog\('',place\.category,0\)/, 'suggested same-category first');
assert.match(page, /searchCatalog\('','',0\)/, 'suggested fill from all published');
assert.match(page, /p\.id===place\.id/, 'suggested excludes self');
assert.match(page, /google\.com\/maps\/dir\/\?api=1&destination=/, 'real directions link');
assert.match(page, /<CatalogMap /, 'embedded real Leaflet map');
assert.match(page, /imageCount/, 'published photo count used');
assert.match(page, /telHref/, 'call link from real phone');

// --- Nothing invented from the reference ---
assert.doesNotMatch(page, /MarkedPlace/, 'no reference branding');
assert.match(page, /computeOpenStatus/, 'open-now state computed from structured owner hours only');
assert.doesNotMatch(suggested, /مفتوح الآن|مفتوح طوال/, 'no invented open-now state on suggested cards');
assert.doesNotMatch(suggested, /rating\s*[:=]|★/, 'no invented ratings');
assert.match(page, /extractYouTubeId/, 'video section embeds only validated YouTube ids from the owner video field');
assert.match(page, /pd-video/, 'video section on the real detail page');

// --- Gallery + suggested card components ---
assert.match(gallery, /'use client'/, 'gallery is interactive');
assert.match(gallery, /\/api\/places\/\$\{placeId\}\/image\?n=\$\{n\}/, 'gallery uses public photo endpoint');
assert.match(gallery, /aria-pressed/, 'gallery thumbs accessible');
assert.match(suggested, /شبين الكوم/, 'suggested city chip');
assert.match(suggested, /reviewed-placeholder-/, 'suggested category-tinted fallback for photo-less places');
assert.doesNotMatch(suggested, /place-placeholder\.svg/, 'legacy house-icon placeholder retired from suggested cards');
assert.match(suggested, /sug-photo/, 'suggested photo sits in its own clipped wrapper so the circle can overlap the boundary');
assert.match(suggested, /FavoriteButton/, 'suggested favorite button wired');

// --- CSS ---
assert.match(css, /\.pd-layout\{/, 'css two-column detail layout');
assert.match(css, /\.pd-side\{position:sticky/, 'css sticky sidebar');
assert.match(css, /\.sug-card\{/, 'css suggested cards');
assert.match(css, /\.sug-circle\{/, 'css overlapping circle thumb');
assert.match(css, /\.sug-circle\{[^}]*translateY\(50%\)/, 'circle straddles the photo/body boundary like the reference');
assert.match(css, /\.sug-photo\{/, 'css clipped photo wrapper for suggested cards');
assert.match(css, /\.sug-fallback\{[^}]*place-items:center/, 'suggested fallback centers its icon');
assert.doesNotMatch(suggested, /sug-phone|sug-address/, 'reference cards carry no address/phone rows');
assert.match(page, /pd-cover-bleed/, 'cover bleeds edge-to-edge like the reference');
assert.match(css, /\.pd-tabs\{[^}]*position:sticky/, 'tabs stick under the header like the reference');

// --- Reference actions implemented with real behavior ---
assert.match(tabs, /<ShareButton/, 'detail share button wired');
const shareBtn = read('src/components/ShareButton.tsx');
assert.match(shareBtn, /navigator\.share/, 'share uses native sheet');
assert.match(shareBtn, /clipboard\.writeText/, 'share falls back to copy link');
assert.match(gallery, /pd-lightbox/, 'gallery lightbox');
assert.match(gallery, /aria-modal="true"/, 'lightbox modal semantics');
assert.match(gallery, /Escape/, 'lightbox keyboard close');
const layout = read('src/app/layout.tsx');
assert.match(layout, /<BackToTop\/>/, 'back-to-top mounted globally');
const backToTop = read('src/components/BackToTop.tsx');
assert.match(backToTop, /العودة للأعلى/, 'back-to-top labelled');
assert.match(backToTop, /scrollY>600/, 'back-to-top appears after scroll');

// --- Reference features now backed by real fields/systems (per-place optional) ---
assert.match(page, /المنيو/, 'menu section rendered from owner menu_items');
assert.match(tabs, /PlaceReviews/, 'real visitor reviews section wired');
assert.match(tabs, /PlaceReportButton/, 'real report button wired');
assert.match(page, /pd-status-(open|closed)/, 'computed open/closed status shown in the hours card');
assert.match(page, /facebook_url/, 'social links come from owner fields');
// --- Still honestly absent ---
// «ابعت رسالة» is real now (visitor-owner chat, covered by tests/place-chat.cjs).

// --- Reference richness, still with real data only (MarkedPlace parity batch) ---
const amenitiesLib = read('src/lib/amenities.ts');
assert.match(amenitiesLib, /detectAmenities/, 'amenities derived from the owner description text');
assert.match(amenitiesLib, /wa\.me/, 'whatsapp link built from the real phone number');
assert.match(page, /pd-cover/, 'photo cover hero on the real detail page');
assert.match(page, /مزايا المكان/, 'amenities card on the real detail page');
assert.match(page, /whatsappLink/, 'detail whatsapp action wired to real phone');
assert.match(page, /pd-directions/, 'detail directions action in the map card');
assert.match(page, /pd-cover-text/, 'place name overlaid on the cover like the reference');
assert.match(tabs, /pd-actions/, 'reference action pills row under the tabs');
assert.doesNotMatch(page, /pd-cover-count/, 'photo-count chip retired from the cover');
assert.match(css, /\.pd-cover\{/, 'css photo cover');
assert.match(css, /\.pd-amenity-chip\{/, 'css amenity chips');
assert.match(css, /\.pd-whatsapp-btn\{/, 'css whatsapp button');
const explore = read('src/components/ExploreClient.tsx');
assert.match(explore, /reviewed-placeholder-\$\{place\.category\}/, 'explore card category placeholder');
assert.match(explore, /explore-amenity-chip/, 'explore card amenity chips');

// --- Real tab switching (profile shows everything, menu/reviews own panels) ---
assert.match(tabs, /useState/, 'tabs switch with client state');
assert.match(tabs, /البروفايل/, 'profile tab');
assert.match(tabs, /المنيو/, 'menu tab');
assert.match(tabs, /التقييمات/, 'reviews tab with count');
assert.match(page, /PlaceDetailTabs/, 'detail page mounts the tab shell');
assert.match(page, /pd-status-word/, 'sidebar status card like the reference');
assert.match(page, /pd-week-list/, 'weekly hours toggle in status card');
assert.match(page, /pd-category-row/, 'category card with badge');
assert.match(page, /المسؤول/, 'owner card in sidebar');
assert.match(page, /ملاحظات/, 'notes card in sidebar');

// --- Gallery grid variant, suggested carousel, motion ---
assert.match(page, /variant="grid"/, 'sidebar gallery uses the thumbnail grid');
assert.match(gallery, /pd-gallery-grid/, 'gallery grid variant markup');
assert.match(suggested, /sug-track/, 'suggested cards in a horizontal track');
assert.match(suggested, /prefers-reduced-motion/, 'auto-scroll respects reduced motion');
assert.match(suggested, /FALLBACK_VARIANTS/, 'per-place fallback gradient variants');
assert.match(css, /\.sug-track\{/, 'css suggested track');
assert.match(css, /\.pd-gallery-grid\{/, 'css gallery grid');
assert.match(layout, /<ScrollReveal\/>/, 'scroll reveal mounted globally');

// --- Favorites page: professional grid cards with remove ---
const favoritesComp = read('src/components/CatalogFavorites.tsx');
assert.match(favoritesComp, /layout="grid"/, 'favorites render as grid cards');
assert.match(favoritesComp, /onRemove/, 'favorites cards wire the remove action');
assert.match(suggested, /onRemove/, 'shared card supports remove mode');
assert.doesNotMatch(favoritesComp, /saved-list/, 'plain favorites rows retired');
assert.match(css, /\.sug-grid\{/, 'css favorites grid');
assert.match(css, /\.sug-remove\{/, 'css card remove button');
assert.match(css, /\.favorites-head\{/, 'css favorites heading');

assert.match(favoritesComp, /saved-count/, 'saved places count line');
assert.match(css, /\.saved-count\{/, 'css saved count');
// Layout-critical favorites styles must never be trapped inside the
// reduced-motion media block (they silently vanish for those users).
const motionClose = css.indexOf('\n}', css.indexOf('.rv-init{'));
assert(motionClose > 0 && css.indexOf('.sug-grid{') > motionClose, 'favorites grid styles outside reduced-motion block');

console.log('place detail reference-structure guard checks passed');
