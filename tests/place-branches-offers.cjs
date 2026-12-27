const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (f) => fs.readFileSync(f, 'utf8');

const page = read('src/app/catalog/[id]/page.tsx');
const owner = read('src/components/OwnerWorkspace.tsx');
const suggested = read('src/components/SuggestedPlaces.tsx');
const reviews = read('src/components/PlaceReviews.tsx');
const css = read('src/app/globals.css');
const live = read('src/lib/server/live.ts');
const catalog = read('src/lib/server/production-catalog.ts');

// --- Server schemas carry branches/offers end to end ---
assert.match(catalog, /branches/, 'public catalog zod includes branches');
assert.match(catalog, /offers/, 'public catalog zod includes offers');
assert.match(live, /branchesInput/, 'owner input schema for branches');
assert.match(live, /offersInput/, 'owner input schema for offers');
assert.match(live, /p_branches/, 'save payload carries p_branches');
assert.match(live, /p_offers/, 'save payload carries p_offers');
assert.match(live, /ends_on/, 'offer date pair validated');

// --- Owner form editors (optional, per place) ---
assert.match(owner, /الفروع \(اختياري\)/, 'branches editor in owner form');
assert.match(owner, /العروض \(اختياري\)/, 'offers editor in owner form');
assert.match(owner, /setBranches/, 'branches state managed');
assert.match(owner, /setOffers/, 'offers state managed');
assert.match(owner, /branches:branches\.filter/, 'only filled branches submitted');
assert.match(owner, /offers:offers\.filter/, 'only dated offers submitted');

// --- Detail page: reference tabs + gated branches/offers ---
const tabsComp = read('src/components/PlaceDetailTabs.tsx');
assert.match(tabsComp, /pd-tabs/, 'reference tabs bar on detail page');
assert.match(tabsComp, /البروفايل/, 'profile tab');
assert.match(tabsComp, /المنيو/, 'menu tab');
assert.match(page, /id="pd-profile"/, 'profile anchor target');
assert.match(page, /id="pd-menu"/, 'menu anchor target');
assert.match(tabsComp, /pd-reviews/, 'reviews anchor target');
assert.match(tabsComp, /اكتب تقييم/, 'write-review action');
assert.match(page, /activeOffers/, 'offers filtered to the current Cairo date');
assert.match(page, /العروض الحالية/, 'offers card when an offer is active today');
assert.match(page, /الفروع/, 'branches card gated on owner branches');
assert.match(page, /pd-branch-dir/, 'per-branch directions link');
assert.match(page, /مزايا إضافية/, 'amenities card renamed to reference wording');
assert.match(page, /شاهد الفيديو/, 'video card renamed to reference wording');
assert.match(reviews, /id="pd-reviews"/, 'reviews section carries the tab anchor');

// --- Suggested cards: always-on circle + honest open chip ---
assert.match(suggested, /computeOpenStatus/, 'suggested open state computed from owner hours');
assert.match(suggested, /openingHours/, 'suggested type carries opening hours');
assert.match(suggested, /sug-open-chip/, 'open/closed chip on suggested cards');
assert.doesNotMatch(suggested, /hasPhoto && <span className="sug-circle"/, 'circle is no longer photo-only');
assert.match(page, /openingHours:\(p\.openingHours/, 'detail page passes real hours to suggested cards');

// --- CSS for the new layout pieces ---
for (const cls of ['pd-tabs', 'pd-cover-avatar', 'pd-offer', 'pd-branch', 'owner-offer-row', 'sug-open-chip']) {
  assert.ok(css.includes('.' + cls), `CSS defines .${cls}`);
}
// Cover avatar overlaps the cover's bottom edge (reference logo placement);
// a soft bottom gradient keeps the overlaid place name legible.
assert.match(css, /\.pd-cover-avatar\{[^}]*translateY\(50%\)/, 'cover avatar overlaps the cover edge');
assert.match(css, /\.pd-cover::after\{[^}]*linear-gradient/, 'cover has the soft bottom gradient');
// Catalog pages must not label the live catalog as demo in the header.
for (const f of ['src/app/catalog/page.tsx', 'src/app/catalog/[id]/page.tsx', 'src/app/catalog/loading.tsx']) {
  assert.match(read(f), /<SiteHeader realCatalog/, `${f} passes realCatalog to the header`);
  assert.doesNotMatch(read(f), /<SiteHeader\/>/, `${f} never renders the demo-label header`);
}
// Explore open chip sits under the category chip, clear of the favorite button corner.
assert.match(css, /\.explore-open-chip\{[^}]*inset-inline-start/, 'explore open chip clear of the favorite button');

// --- Published places must actually appear everywhere ---
// Regression: a published snapshot with JSON-null extras (written before the
// extras existed) failed the catalog zod parse and hid EVERY place from the
// homepage, explore, catalog and favorites while detail pages still worked.
assert.match(catalog, /safeParse/, 'catalog rows parsed individually so one bad row cannot hide every place');
assert.match(catalog, /nullable\(\)\.optional\(\)/, 'legacy snapshots with JSON-null extras are tolerated');
const home = read('src/components/Home.tsx');
assert.match(home, /productionDirectory\?<SuggestedPlaces/, 'homepage featured places render as reference-style photo cards');
assert.match(home, /openingHours:p\.openingHours/, 'homepage cards carry the real open/closed state');

console.log('BRANCHES/OFFERS + REFERENCE DETAIL OK');
